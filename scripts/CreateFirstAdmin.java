import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.io.Console;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public final class CreateFirstAdmin {
    private static final Pattern USERNAME = Pattern.compile("^[A-Za-z0-9._-]{3,50}$");
    private static final Pattern EMAIL = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern MOBILE = Pattern.compile("^[6-9]\\d{9}$");

    private CreateFirstAdmin() {}

    public static void main(String[] args) throws Exception {
        Console console = System.console();
        if (console == null) {
            throw new IllegalStateException("Run this tool from a PowerShell or Windows Terminal window so passwords can be entered privately.");
        }

        String dbUrl = requiredEnv("RURAL_BOOTSTRAP_DB_URL");
        String dbUser = requiredEnv("RURAL_BOOTSTRAP_DB_USER");
        String dbPassword = requiredEnv("RURAL_BOOTSTRAP_DB_PASSWORD");
        Set<String> allowedDomains = Arrays.stream(System.getenv().getOrDefault("RURAL_BOOTSTRAP_ALLOWED_EMAIL_DOMAINS", "").split(","))
                .map(String::trim)
                .map(s -> s.toLowerCase(Locale.ROOT))
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toSet());

        console.printf("Create the first administrator for this local project.%n");
        String name = requiredInput(console, "Full name: ");
        if (name.length() < 2 || name.length() > 100) {
            throw new IllegalArgumentException("Name must be between 2 and 100 characters.");
        }

        String username = requiredInput(console, "Username (3-50 letters, numbers, dots, underscores, or hyphens): ");
        if (!USERNAME.matcher(username).matches()) {
            throw new IllegalArgumentException("Username format is invalid.");
        }

        String email = requiredInput(console, "Email: ").toLowerCase(Locale.ROOT);
        if (!EMAIL.matcher(email).matches()) {
            throw new IllegalArgumentException("Email format is invalid.");
        }
        String domain = email.substring(email.indexOf('@') + 1);
        if (!allowedDomains.isEmpty() && !allowedDomains.contains("*") && !allowedDomains.contains(domain)) {
            throw new IllegalArgumentException("Email domain is not in ALLOWED_EMAIL_DOMAINS in .env.");
        }

        String phoneInput = console.readLine("Indian mobile number (optional, for OTP login): ").trim();
        String phone = null;
        if (!phoneInput.isEmpty()) {
            String digits = phoneInput.replaceAll("[^0-9]", "");
            if (digits.length() == 12 && digits.startsWith("91")) digits = digits.substring(2);
            if (!MOBILE.matcher(digits).matches()) {
                throw new IllegalArgumentException("Mobile number must be a valid 10-digit Indian number.");
            }
            phone = "+91 " + digits;
        }

        char[] passwordChars = console.readPassword("Choose administrator password (at least 12 characters): ");
        char[] confirmChars = console.readPassword("Confirm password: ");
        try {
            if (passwordChars == null || passwordChars.length < 12) {
                throw new IllegalArgumentException("Password must be at least 12 characters.");
            }
            if (!Arrays.equals(passwordChars, confirmChars)) {
                throw new IllegalArgumentException("Passwords did not match.");
            }

            String passwordHash = new BCryptPasswordEncoder(12).encode(new String(passwordChars));
            createAccount(dbUrl, dbUser, dbPassword, name, username, email, phone, passwordHash);
            console.printf("Administrator account created. You can now sign in with username '%s'.%n", username);
        } finally {
            if (passwordChars != null) Arrays.fill(passwordChars, '\0');
            if (confirmChars != null) Arrays.fill(confirmChars, '\0');
        }
    }

    private static void createAccount(String url, String user, String password, String name,
                                      String username, String email, String phone, String passwordHash) throws Exception {
        try (Connection connection = DriverManager.getConnection(url, user, password)) {
            connection.setAutoCommit(false);
            try {
                try (Statement statement = connection.createStatement();
                     ResultSet result = statement.executeQuery("SELECT COUNT(*) FROM users")) {
                    result.next();
                    if (result.getLong(1) != 0) {
                        throw new IllegalStateException("The users table is not empty. First-admin setup is only allowed before any account exists.");
                    }
                }

                String sql = "INSERT INTO users (name, username, email, password_hash, role, phone_number, active) " +
                        "VALUES (?, ?, ?, ?, 'ROLE_ADMIN', ?, TRUE)";
                try (PreparedStatement statement = connection.prepareStatement(sql)) {
                    statement.setString(1, name);
                    statement.setString(2, username);
                    statement.setString(3, email);
                    statement.setString(4, passwordHash);
                    statement.setString(5, phone);
                    statement.executeUpdate();
                }
                connection.commit();
            } catch (Exception ex) {
                connection.rollback();
                throw ex;
            }
        }
    }

    private static String requiredInput(Console console, String prompt) {
        String value = console.readLine(prompt).trim();
        if (value.isEmpty()) throw new IllegalArgumentException("This field is required.");
        return value;
    }

    private static String requiredEnv(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) throw new IllegalStateException("Missing environment value: " + name);
        return value;
    }
}
