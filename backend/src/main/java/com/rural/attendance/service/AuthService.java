package com.rural.attendance.service;

import com.rural.attendance.dto.*;
import com.rural.attendance.entity.User;
import com.rural.attendance.exception.BadRequestException;
import com.rural.attendance.exception.ConflictException;
import com.rural.attendance.exception.ResourceNotFoundException;
import com.rural.attendance.exception.TooManyRequestsException;
import com.rural.attendance.repository.TeacherClassAssignmentRepository;
import com.rural.attendance.repository.UserRepository;
import com.rural.attendance.security.JwtTokenProvider;
import com.rural.attendance.security.PasswordPolicyValidator;
import com.rural.attendance.security.QualificationValidator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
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
    private static final int MAX_LOGIN_ATTEMPTS = 5;
    private static final int LOCKOUT_HOURS = 4;

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final TeacherClassAssignmentRepository assignmentRepository;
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
                       TeacherClassAssignmentRepository assignmentRepository,
                       JwtTokenProvider tokenProvider,
                       PasswordEncoder passwordEncoder,
                       GoogleTokenVerifierService googleTokenVerifierService,
                       EmailOtpService emailOtpService,
                       SmsOtpService smsOtpService) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.assignmentRepository = assignmentRepository;
        this.tokenProvider = tokenProvider;
        this.passwordEncoder = passwordEncoder;
        this.googleTokenVerifierService = googleTokenVerifierService;
        this.emailOtpService = emailOtpService;
        this.smsOtpService = smsOtpService;
    }

    @Transactional(noRollbackFor = {BadCredentialsException.class, TooManyRequestsException.class, BadRequestException.class})
    public AuthResponse login(LoginRequest request) {
        String identifier = request.getUsername().trim();
        User user = findUserByIdentifier(identifier)
                .orElseThrow(() -> new BadCredentialsException("Invalid username, email, mobile number, or password"));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account is deactivated or resigned. Please contact the Principal / administrator.");
        }

        LocalDateTime now = LocalDateTime.now();
        if (user.getLockUntil() != null) {
            if (now.isBefore(user.getLockUntil())) {
                long minsLeft = Math.max(1, Duration.between(now, user.getLockUntil()).toMinutes());
                long hrs = minsLeft / 60;
                long remMins = minsLeft % 60;
                throw new TooManyRequestsException(
                        "Too many failed login attempts (5/5). Try again later in "
                                + (hrs > 0 ? hrs + "h " + remMins + "m" : remMins + " minutes") + "."
                );
            } else {
                // 4-hour lockout expired — grant a fresh 5-attempt window
                user.setFailedLoginAttempts(0);
                user.setLockUntil(null);
                userRepository.save(user);
            }
        }

        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(user.getUsername(), request.getPassword())
            );
            user.setFailedLoginAttempts(0);
            user.setLockUntil(null);
            userRepository.save(user);

            SecurityContextHolder.getContext().setAuthentication(authentication);
            String jwt = tokenProvider.generateToken(authentication);
            return buildAuthResponse(user, jwt);
        } catch (BadCredentialsException ex) {
            int attempts = (user.getFailedLoginAttempts() != null ? user.getFailedLoginAttempts() : 0) + 1;
            if (attempts >= MAX_LOGIN_ATTEMPTS) {
                user.setFailedLoginAttempts(attempts);
                user.setLockUntil(now.plusHours(LOCKOUT_HOURS));
                userRepository.save(user);
                throw new TooManyRequestsException(
                        "Maximum 5 failed login attempts exceeded. Your account is locked for " + LOCKOUT_HOURS + " hours. Please try again later."
                );
            }
            user.setFailedLoginAttempts(attempts);
            userRepository.save(user);
            int remaining = MAX_LOGIN_ATTEMPTS - attempts;
            throw new BadCredentialsException(
                    "Invalid credentials. " + remaining + " attempt(s) remaining before " + LOCKOUT_HOURS + "-hour lockout."
            );
        }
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
            response.put("notice", delivery.detail() + " (Using local Demo OTP mode.)");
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
            response.put("notice", delivery.detail() + " (Using local Demo OTP mode.)");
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
        String trimmed = rawPhone.trim();
        if (!MOBILE_PATTERN.matcher(trimmed).matches()) {
            throw new BadRequestException("Mobile number must be exactly 10 numeric digits starting with 6, 7, 8, or 9");
        }
        return trimmed;
    }

    private Optional<User> findUserByIdentifier(String identifier) {
        String trimmed = identifier.trim();
        Optional<User> byUserOrEmail = userRepository.findByUsernameOrEmail(trimmed, trimmed.toLowerCase());
        if (byUserOrEmail.isPresent()) {
            return byUserOrEmail;
        }
        Optional<User> byCode = userRepository.findByTeacherCode(trimmed.toUpperCase());
        if (byCode.isPresent()) {
            return byCode;
        }
        if (MOBILE_PATTERN.matcher(trimmed).matches()) {
            return userRepository.findByNormalizedPhoneNumber(trimmed);
        }
        return Optional.empty();
    }

    private AuthResponse buildAuthResponse(User user, String jwt) {
        long expiresAt = tokenProvider.getExpiryEpochMillis(jwt);
        AuthResponse res = new AuthResponse(
                jwt,
                user.getId(),
                user.getName(),
                user.getUsername(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getRole(),
                expiresAt
        );
        res.setTeacherCode(user.getTeacherCode());
        res.setMustChangePassword(user.getMustChangePassword());
        return res;
    }

    @Transactional(readOnly = true)
    public User getCurrentAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new BadRequestException("No authenticated user found in session");
        }
        String username = authentication.getName();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found: " + username));
        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new org.springframework.security.access.AccessDeniedException("Account is deactivated or resigned.");
        }
        return user;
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

    @Transactional(readOnly = true)
    public String generateNextTeacherCode(String role) {
        String prefix = "ROLE_ADMIN".equals(role) ? "ADM-" : "TCH-";
        int maxSeq = 0;
        for (User u : userRepository.findAll()) {
            String code = u.getTeacherCode();
            if (code != null && code.toUpperCase().startsWith(prefix)) {
                try {
                    int n = Integer.parseInt(code.substring(prefix.length()).replaceAll("\\D", ""));
                    if (n > maxSeq) maxSeq = n;
                } catch (NumberFormatException ignored) {
                }
            }
        }
        int next = maxSeq + 1;
        String candidate = String.format("%s%03d", prefix, next);
        while (userRepository.existsByTeacherCode(candidate)) {
            next++;
            candidate = String.format("%s%03d", prefix, next);
        }
        return candidate;
    }

    @Transactional
    public UserProfileDto createTeacher(CreateTeacherRequest request) {
        User saved = saveNewUserEntity(request, "ROLE_TEACHER");
        return toDto(saved);
    }

    @Transactional
    public UserProfileDto createUserAccount(CreateTeacherRequest request, String role) {
        String targetRole = ("ROLE_ADMIN".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role))
                ? "ROLE_ADMIN"
                : "ROLE_TEACHER";
        return toDto(saveNewUserEntity(request, targetRole));
    }

    private User saveNewUserEntity(CreateTeacherRequest request, String targetRole) {
        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();
        String normalizedPhone = normalizeIndianMobile(request.getPhoneNumber());

        PasswordPolicyValidator.validate(request.getPassword());
        validateEmailDomain(email);
        String validatedQualification = QualificationValidator.validateAndNormalize(
                request.getQualification(),
                "ROLE_TEACHER".equals(targetRole)
        );

        if (userRepository.existsByUsername(username)) {
            throw new ConflictException("Username is already taken");
        }
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("Email is already registered");
        }
        if (userRepository.findByNormalizedPhoneNumber(normalizedPhone).isPresent()) {
            throw new ConflictException("This mobile number already exists for another user: +91 " + normalizedPhone);
        }

        String code = (request.getTeacherCode() != null && !request.getTeacherCode().isBlank())
                ? request.getTeacherCode().trim().toUpperCase()
                : generateNextTeacherCode(targetRole);
        if (userRepository.existsByTeacherCode(code)) {
            throw new ConflictException("Teacher / Staff ID is already assigned: " + code);
        }

        User user = new User();
        user.setName(request.getName().trim());
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setRole(targetRole);
        user.setPhoneNumber(normalizedPhone);
        user.setTeacherCode(code);
        user.setGender(request.getGender());
        user.setQualification(validatedQualification);
        user.setAddress(request.getAddress());
        user.setJoiningDate(request.getJoiningDate() != null ? request.getJoiningDate() : java.time.LocalDate.now());
        user.setMustChangePassword(Boolean.TRUE.equals(request.getMustChangePassword()));
        user.setActive(true);

        return userRepository.save(user);
    }

    @Transactional
    public UserProfileDto updateUserProfile(Long userId, Map<String, Object> updates, User caller) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        boolean isCallerAdmin = caller != null && "ROLE_ADMIN".equals(caller.getRole());
        if (!isCallerAdmin && !caller.getId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("You can only edit your own profile");
        }

        if (updates.get("name") != null && !String.valueOf(updates.get("name")).isBlank()) {
            String name = String.valueOf(updates.get("name")).trim();
            if (!name.matches("^[A-Za-z ]{2,50}$")) {
                throw new BadRequestException("Name must contain only letters and spaces (2-50 characters)");
            }
            target.setName(name);
        }
        if (updates.get("email") != null && !String.valueOf(updates.get("email")).isBlank()) {
            String email = String.valueOf(updates.get("email")).trim().toLowerCase();
            if (!email.equalsIgnoreCase(target.getEmail())) {
                validateEmailDomain(email);
                if (userRepository.existsByEmail(email)) {
                    throw new ConflictException("Email is already registered");
                }
                target.setEmail(email);
            }
        }
        if (updates.get("phoneNumber") != null && !String.valueOf(updates.get("phoneNumber")).isBlank()) {
            String phone = normalizeIndianMobile(String.valueOf(updates.get("phoneNumber")));
            if (!phone.equals(target.getPhoneNumber())) {
                if (userRepository.findByNormalizedPhoneNumber(phone).isPresent()) {
                    throw new ConflictException("This mobile number already exists for another user: +91 " + phone);
                }
                target.setPhoneNumber(phone);
            }
        }
        if (updates.containsKey("gender")) target.setGender(updates.get("gender") != null ? String.valueOf(updates.get("gender")) : null);
        if (updates.containsKey("qualification")) {
            String qualRaw = updates.get("qualification") != null ? String.valueOf(updates.get("qualification")) : null;
            target.setQualification(QualificationValidator.validateAndNormalize(qualRaw, "ROLE_TEACHER".equals(target.getRole())));
        }
        if (updates.containsKey("address")) target.setAddress(updates.get("address") != null ? String.valueOf(updates.get("address")) : null);
        if (isCallerAdmin && updates.get("joiningDate") != null && !String.valueOf(updates.get("joiningDate")).isBlank()) {
            target.setJoiningDate(java.time.LocalDate.parse(String.valueOf(updates.get("joiningDate"))));
        }

        return toDto(userRepository.save(target));
    }

    @Transactional
    public void changeOwnPassword(String currentPassword, String newPassword) {
        User user = getCurrentAuthenticatedUser();
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect.");
        }
        PasswordPolicyValidator.validate(newPassword);
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(false);
        userRepository.save(user);
    }

    @Transactional
    public void adminResetPassword(Long userId, String newPassword, boolean mustChange) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        PasswordPolicyValidator.validate(newPassword);
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(mustChange);
        userRepository.save(user);
    }

    @Transactional
    public void deleteTeacherOrUser(Long userId, User currentAdmin) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        if (currentAdmin != null && currentAdmin.getId().equals(target.getId())) {
            throw new BadRequestException("You cannot delete your own active Principal account.");
        }
        if (Boolean.TRUE.equals(target.getActive())) {
            throw new BadRequestException("Please deactivate the account before deleting it permanently.");
        }
        assignmentRepository.deleteByTeacherId(userId);
        try {
            userRepository.delete(target);
        } catch (Exception ex) {
            throw new BadRequestException("User has historical attendance/audit records and cannot be hard-deleted; keep account deactivated instead.");
        }
    }

    @Transactional
    public UserProfileDto toggleUserActive(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        user.setActive(!Boolean.TRUE.equals(user.getActive()));
        return toDto(userRepository.save(user));
    }

    public UserProfileDto toDto(User u) {
        UserProfileDto dto = new UserProfileDto(
                u.getId(),
                u.getName(),
                u.getUsername(),
                u.getEmail(),
                u.getRole(),
                u.getPhoneNumber(),
                u.getActive()
        );
        dto.setTeacherCode(u.getTeacherCode());
        dto.setGender(u.getGender());
        dto.setQualification(u.getQualification());
        dto.setAddress(u.getAddress());
        dto.setJoiningDate(u.getJoiningDate());
        dto.setMustChangePassword(u.getMustChangePassword());
        return dto;
    }

    private record OtpEntry(String otp, long expiresAt, int attempts) {}
}
