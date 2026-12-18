package com.rural.attendance.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class WebSecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public WebSecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(
                    "/auth/login", "/api/auth/login",
                    "/auth/google", "/api/auth/google",
                    "/auth/mobile/**", "/api/auth/mobile/**",
                    "/auth/email/**", "/api/auth/email/**",
                    "/auth/config", "/api/auth/config",
                    "/auth/health", "/api/auth/health"
                ).permitAll()
                .requestMatchers(HttpMethod.GET, "/classes/**", "/api/classes/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers(HttpMethod.POST, "/classes/**", "/api/classes/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/classes/**", "/api/classes/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/classes/**", "/api/classes/**").hasRole("ADMIN")
                .requestMatchers("/students/**", "/api/students/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers(HttpMethod.GET, "/holidays/**", "/api/holidays/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/holidays/**", "/api/holidays/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.GET, "/academic-years/**", "/api/academic-years/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/academic-years/**", "/api/academic-years/**").hasRole("ADMIN")
                .requestMatchers("/attendance/**", "/api/attendance/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/leaves/**", "/api/leaves/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/notices/**", "/api/notices/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/sync/**", "/api/sync/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/reports/**", "/api/reports/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/dashboard/**", "/api/dashboard/**").hasAnyRole("ADMIN", "TEACHER")
                .requestMatchers("/admin/**", "/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated()
            );

        http.addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private List<String> allowedOrigins;

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        List<String> normalizedOrigins = allowedOrigins.stream()
                .map(o -> o == null ? "" : o.trim().replaceAll("/+$", ""))
                .filter(o -> !o.isEmpty())
                .toList();

        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(normalizedOrigins);
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(Arrays.asList("Authorization", "Content-Type", "X-Requested-With", "Accept", "Origin", "Access-Control-Request-Method", "Access-Control-Request-Headers"));
        configuration.setExposedHeaders(List.of("Authorization"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
