package com.rural.attendance.security;

import com.rural.attendance.entity.User;
import com.rural.attendance.repository.UserRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String usernameOrEmail) throws UsernameNotFoundException {
        String trimmed = usernameOrEmail != null ? usernameOrEmail.trim() : "";
        User user = userRepository.findByUsernameOrEmail(trimmed, trimmed.toLowerCase())
                .orElseThrow(() -> new UsernameNotFoundException("User not found with username or email: " + trimmed));

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new UsernameNotFoundException("User account is deactivated: " + usernameOrEmail);
        }

        return new org.springframework.security.core.userdetails.User(
                user.getUsername(),
                user.getPasswordHash(),
                Collections.singletonList(new SimpleGrantedAuthority(user.getRole()))
        );
    }
}
