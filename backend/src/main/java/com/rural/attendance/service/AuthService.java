package com.rural.attendance.service;

import com.rural.attendance.dto.*;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.repository.UserRepository;
import com.rural.attendance.security.JwtTokenProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern MOBILE_PATTERN = Pattern.compile("^[6-9]\\d{9}$");
    private static final long OTP_TTL_MS = 5 * 60 * 1000L; // 5 minutes
    private static final int MAX_OTP_ATTEMPTS = 5;

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final JwtTokenProvider tokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final GoogleTokenVerifierService googleTokenVerifierService;
    private final EmailOtpService emailOtpService;
    private final SmsOtpService smsOtpService;
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, OtpEntry> otpStore = new ConcurrentHashMap<>();
    private final Map<String, OtpEntry> emailOtpStore = new ConcurrentHashMap<>();

    @Value("${app.auth.allowed-email-domains:ruraledu.in,gmail.com,edu.in,gov.in}")
    private List<String> allowedEmailDomains;

    @Value("${app.otp.demo-mode:false}")
    private boolean otpDemoMode;

    public AuthService(AuthenticationManager authenticationManager,
                       UserRepository userRepository,
                       JwtTokenProvider tokenProvider,
                       PasswordEncoder passwordEncoder,
                       GoogleTokenVerifierService googleTokenVerifierService,
                       EmailOtpService emailOtpService,
                       SmsOtpService smsOtpService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.tokenProvider = tokenProvider;
        this.passwordEncoder = passwordEncoder;
        this.googleTokenVerifierService = googleTokenVerifierService;
        this.emailOtpService = emailOtpService;
        this.smsOtpService = smsOtpService;
    }

    public AuthResponse login(LoginRequest request) {
        String identifier = request.getUsername().trim();
        User user = findUserByIdentifier(identifier)
                .orElseThrow(() -> new BadRequestException("Invalid username, email, mobile number, or password"));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }

        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(user.getUsername(), request.getPassword())
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);
        String jwt = tokenProvider.generateToken(authentication);
        return buildAuthResponse(user, jwt);
    }

    public Map<String, Object> requestMobileOtp(MobileOtpRequest request) {
        String normalizedPhone = normalizeIndianMobile(request.getPhoneNumber());
        User user = userRepository.findByNormalizedPhoneNumber(normalizedPhone)
                .orElseThrow(() -> new BadRequestException("No active account is registered with mobile number: " + normalizedPhone));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }

        String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
        otpStore.put(normalizedPhone, new OtpEntry(otp, System.currentTimeMillis() + OTP_TTL_MS, 0));

        SmsOtpService.SmsDeliveryResult delivery = smsOtpService.sendOtpSms(normalizedPhone, otp, user.getName(), 5);
        if (!delivery.delivered() && !otpDemoMode) {
            otpStore.remove(normalizedPhone);
            throw new BadRequestException("Unable to send SMS OTP via Twilio: " + delivery.detail());
        }

        log.info("Processed mobile sign-in OTP for user '{}' (******{}, method={})",
                user.getUsername(), normalizedPhone.substring(6), delivery.delivered() ? "TWILIO_SMS" : "DEMO_FALLBACK");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("maskedPhone", "******" + normalizedPhone.substring(6));
        response.put("expiresInSeconds", OTP_TTL_MS / 1000);
        response.put("smsSent", delivery.delivered());
        response.put("deliveryMethod", delivery.delivered() ? "TWILIO_SMS" : "DEMO_FALLBACK");
        if (!delivery.delivered() && otpDemoMode) {
            response.put("demoOtp", otp);
            response.put("notice", "Twilio credentials not configured; using local Demo OTP mode.");
        }
        return response;
    }

    public AuthResponse verifyMobileOtp(MobileOtpVerifyRequest request) {
        String normalizedPhone = normalizeIndianMobile(request.getPhoneNumber());
        OtpEntry entry = otpStore.get(normalizedPhone);

        if (entry == null) {
            throw new BadRequestException("No active OTP request found. Please request a new OTP.");
        }
        if (System.currentTimeMillis() > entry.expiresAt()) {
            otpStore.remove(normalizedPhone);
            throw new BadRequestException("OTP has expired. Please request a new OTP.");
        }
        if (entry.attempts() >= MAX_OTP_ATTEMPTS) {
            otpStore.remove(normalizedPhone);
            throw new BadRequestException("Too many incorrect OTP attempts. Please request a new OTP.");
        }

        if (!entry.otp().equals(request.getOtp().trim())) {
            otpStore.put(normalizedPhone, new OtpEntry(entry.otp(), entry.expiresAt(), entry.attempts() + 1));
            throw new BadRequestException("Invalid OTP code. Please check and try again.");
        }

        otpStore.remove(normalizedPhone);

        User user = userRepository.findByNormalizedPhoneNumber(normalizedPhone)
                .orElseThrow(() -> new ResourceNotFoundException("Registered mobile account not found"));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }

        String jwt = tokenProvider.generateTokenFromUsername(user.getUsername());
        return buildAuthResponse(user, jwt);
    }

    public Map<String, Object> requestEmailOtp(EmailOtpRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        validateEmailDomain(email);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new BadRequestException("No active account is registered with email: " + email));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }

        String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
        emailOtpStore.put(email, new OtpEntry(otp, System.currentTimeMillis() + OTP_TTL_MS, 0));

        EmailOtpService.EmailDeliveryResult delivery = emailOtpService.sendOtpEmail(email, otp, user.getName(), 5);
        if (!delivery.delivered() && !otpDemoMode) {
            emailOtpStore.remove(email);
            throw new BadRequestException("Unable to send OTP email via Nodemailer: " + delivery.detail());
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("maskedEmail", maskEmail(email));
        response.put("expiresInSeconds", OTP_TTL_MS / 1000);
        response.put("emailSent", delivery.delivered());
        response.put("deliveryMethod", delivery.delivered() ? "NODEMAILER_SMTP" : "DEMO_FALLBACK");
        if (!delivery.delivered() && otpDemoMode) {
            response.put("demoOtp", otp);
            response.put("notice", "SMTP not configured/reachable; using local Demo OTP mode.");
        }
        return response;
    }

    public AuthResponse verifyEmailOtp(EmailOtpVerifyRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        validateEmailDomain(email);

        OtpEntry entry = emailOtpStore.get(email);
        if (entry == null) {
            throw new BadRequestException("No active email OTP request found. Please request a new OTP.");
        }
        if (System.currentTimeMillis() > entry.expiresAt()) {
            emailOtpStore.remove(email);
            throw new BadRequestException("Email OTP has expired. Please request a new OTP.");
        }
        if (entry.attempts() >= MAX_OTP_ATTEMPTS) {
            emailOtpStore.remove(email);
            throw new BadRequestException("Too many incorrect OTP attempts. Please request a new OTP.");
        }

        if (!entry.otp().equals(request.getOtp().trim())) {
            emailOtpStore.put(email, new OtpEntry(entry.otp(), entry.expiresAt(), entry.attempts() + 1));
            throw new BadRequestException("Invalid OTP code. Please check and try again.");
        }

        emailOtpStore.remove(email);

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Registered email account not found"));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }

        String jwt = tokenProvider.generateTokenFromUsername(user.getUsername());
        return buildAuthResponse(user, jwt);
    }

    private String maskEmail(String email) {
        int atIndex = email.indexOf('@');
        if (atIndex <= 1) return email;
        String local = email.substring(0, atIndex);
        String domain = email.substring(atIndex);
        if (local.length() <= 2) {
            return local.charAt(0) + "***" + domain;
        }
        return local.substring(0, 2) + "***" + domain;
    }

    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        GoogleTokenVerifierService.GoogleUserInfo googleUser = googleTokenVerifierService.verifyIdToken(request.getIdToken());
        validateEmailDomain(googleUser.email());

        User user = userRepository.findByEmail(googleUser.email())
                .orElseThrow(() -> new BadRequestException(
                        "No school account is registered for Google email '" + googleUser.email() + "'. Ask your Administrator to register your email first."
                ));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }

        String jwt = tokenProvider.generateTokenFromUsername(user.getUsername());
        return buildAuthResponse(user, jwt);
    }

    @Transactional(readOnly = true)
    public AuthResponse refreshSession() {
        User user = getCurrentAuthenticatedUser();
        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated. Please contact the administrator.");
        }
        String jwt = tokenProvider.generateTokenFromUsername(user.getUsername());
        return buildAuthResponse(user, jwt);
    }

    public Map<String, Object> getPublicAuthConfig() {
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("googleEnabled", googleTokenVerifierService.isConfigured());
        config.put("googleClientId", googleTokenVerifierService.getGoogleClientId());
        config.put("allowedEmailDomains", allowedEmailDomains);
        config.put("otpDemoMode", otpDemoMode);
        config.put("emailOtpEnabled", true);
        config.put("twilioConfigured", smsOtpService.isConfigured());
        return config;
    }

    public void validateEmailDomain(String email) {
        if (!StringUtils.hasText(email) || !EMAIL_PATTERN.matcher(email.trim()).matches()) {
            throw new BadRequestException("Invalid email format");
        }
        String normalizedEmail = email.trim().toLowerCase();
        String domain = normalizedEmail.substring(normalizedEmail.indexOf('@') + 1);

        if (allowedEmailDomains == null || allowedEmailDomains.isEmpty()) {
            return;
        }
        boolean wildcardAllowed = allowedEmailDomains.stream().anyMatch(d -> "*".equals(d.trim()));
        if (wildcardAllowed) {
            return;
        }
        boolean matched = allowedEmailDomains.stream()
                .map(d -> d.trim().toLowerCase())
                .anyMatch(d -> d.equals(domain));

        if (!matched) {
            throw new BadRequestException(
                    "Email domain '@" + domain + "' is not permitted. Allowed domains: " + String.join(", ", allowedEmailDomains)
            );
        }
    }

    public String normalizeIndianMobile(String rawPhone) {
        if (!StringUtils.hasText(rawPhone)) {
            throw new BadRequestException("Mobile number is required");
        }
        String digits = rawPhone.replaceAll("[^0-9]", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        }
        if (!MOBILE_PATTERN.matcher(digits).matches()) {
            throw new BadRequestException("Mobile number must be a valid 10-digit Indian number starting with 6-9");
        }
        return digits;
    }

    private Optional<User> findUserByIdentifier(String identifier) {
        String trimmed = identifier.trim();
        Optional<User> byUserOrEmail = userRepository.findByUsernameOrEmail(trimmed, trimmed.toLowerCase());
        if (byUserOrEmail.isPresent()) {
            return byUserOrEmail;
        }
        String digits = identifier.replaceAll("[^0-9]", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        }
        if (MOBILE_PATTERN.matcher(digits).matches()) {
            return userRepository.findByNormalizedPhoneNumber(digits);
        }
        return Optional.empty();
    }

    private AuthResponse buildAuthResponse(User user, String jwt) {
        long expiresAt = tokenProvider.getExpiryEpochMillis(jwt);
        return new AuthResponse(
                jwt,
                user.getId(),
                user.getName(),
                user.getUsername(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getRole(),
                expiresAt
        );
    }

    @Transactional(readOnly = true)
    public User getCurrentAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new BadRequestException("No authenticated user found in session");
        }
        String username = authentication.getName();
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + username));
    }

    @Transactional(readOnly = true)
    public UserProfileDto getCurrentUserProfile() {
        User user = getCurrentAuthenticatedUser();
        return toDto(user);
    }

    @Transactional(readOnly = true)
    public List<UserProfileDto> getTeachers() {
        return userRepository.findByRoleAndActive("ROLE_TEACHER", true)
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<UserProfileDto> getAllUsers() {
        return userRepository.findAll()
                .stream()
                .map(this::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public UserProfileDto createTeacher(CreateTeacherRequest request) {
        User saved = saveNewTeacherEntity(request);
        return toDto(saved);
    }

    private User saveNewTeacherEntity(CreateTeacherRequest request) {
        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();
        String normalizedPhone = normalizeIndianMobile(request.getPhoneNumber());

        validateEmailDomain(email);

        if (userRepository.existsByUsername(username)) {
            throw new BadRequestException("Username is already taken");
        }
        if (userRepository.existsByEmail(email)) {
            throw new BadRequestException("Email is already registered");
        }
        if (userRepository.findByNormalizedPhoneNumber(normalizedPhone).isPresent()) {
            throw new BadRequestException("Mobile number is already registered to another user");
        }

        User teacher = new User();
        teacher.setName(request.getName().trim());
        teacher.setUsername(username);
        teacher.setEmail(email);
        teacher.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        teacher.setRole("ROLE_TEACHER");
        teacher.setPhoneNumber("+91 " + normalizedPhone);
        teacher.setActive(true);

        return userRepository.save(teacher);
    }

    @Transactional
    public UserProfileDto toggleUserActive(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        user.setActive(!Boolean.TRUE.equals(user.getActive()));
        return toDto(userRepository.save(user));
    }

    private UserProfileDto toDto(User u) {
        return new UserProfileDto(
                u.getId(),
                u.getName(),
                u.getUsername(),
                u.getEmail(),
                u.getRole(),
                u.getPhoneNumber(),
                u.getActive()
        );
    }

    private record OtpEntry(String otp, long expiresAt, int attempts) {}
}
