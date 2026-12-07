package com.habittracker.config;

import com.habittracker.user.Role;
import com.habittracker.user.User;
import com.habittracker.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ensures the configured administrator account exists and holds the ADMIN role on startup.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AdminInitializer implements ApplicationRunner {

    private final AdminProperties adminProperties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!adminProperties.isEnabled()) {
            return;
        }
        if (adminProperties.getEmail() == null || adminProperties.getEmail().trim().isEmpty()) {
            return;
        }

        String normalizedEmail = adminProperties.getEmail().toLowerCase().trim();
        User existing = userRepository.findByEmail(normalizedEmail).orElse(null);

        if (existing != null) {
            boolean changed = false;
            if (existing.getRole() != Role.ADMIN) {
                existing.setRole(Role.ADMIN);
                changed = true;
            }
            if (!existing.isActive()) {
                existing.setActive(true);
                changed = true;
            }
            if (changed) {
                userRepository.save(existing);
                log.info("Updated configured admin privileges for {}", normalizedEmail);
            }
            return;
        }

        if (adminProperties.getPassword() == null || adminProperties.getPassword().trim().isEmpty()) {
            log.warn("Admin seeding skipped for {}: password is not configured", normalizedEmail);
            return;
        }

        String displayName = (adminProperties.getName() != null && !adminProperties.getName().trim().isEmpty())
                ? adminProperties.getName().trim()
                : "System Admin";

        User admin = User.builder()
                .email(normalizedEmail)
                .name(displayName)
                .passwordHash(passwordEncoder.encode(adminProperties.getPassword()))
                .role(Role.ADMIN)
                .active(true)
                .build();

        userRepository.save(admin);
        log.info("Seeded default admin account {}", normalizedEmail);
    }
}
