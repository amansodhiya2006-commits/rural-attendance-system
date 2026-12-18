package com.rural.attendance.security;

import com.rural.attendance.exception.BadRequestException;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Validates that teacher qualifications contain genuine recognized academic degrees / teaching credentials.
 */
public final class QualificationValidator {

    public static final Set<String> VALID_DEGREES = Set.of(
            "B.ED", "BED", "D.EL.ED", "DELED", "M.ED", "MED", "B.EL.ED", "BELED",
            "BTC", "JBT", "NTT", "B.P.ED", "BPED", "M.P.ED", "MPED", "D.ED", "DED",
            "B.A", "BA", "B.A.", "M.A", "MA", "M.A.",
            "B.SC", "BSC", "B.SC.", "M.SC", "MSC", "M.SC.",
            "B.COM", "BCOM", "M.COM", "MCOM",
            "B.TECH", "BTECH", "M.TECH", "MTECH", "B.E", "BE", "M.E", "ME",
            "BCA", "MCA", "BBA", "MBA", "BBM", "MBM",
            "B.FA", "BFA", "M.FA", "MFA", "B.DES", "M.DES",
            "B.ARCH", "BARCH", "M.ARCH", "MARCH",
            "B.PHARM", "BPHARM", "M.PHARM", "MPHARM", "MBBS", "BDS", "BAMS", "BHMS", "BUMS", "MD", "MS",
            "LLB", "LL.B", "LLM", "LL.M", "BA LLB", "BBA LLB",
            "B.LIB", "BLIB", "M.LIB", "MLIB", "B.SW", "BSW", "M.SW", "MSW",
            "PH.D", "PHD", "M.PHIL", "MPHIL", "D.LIT", "DLIT", "D.SC", "DSC",
            "B.S", "BS", "M.S", "M.S.", "B.F.A", "PGDM", "PGDCA", "DCA",
            "CTET", "STET", "UPTET", "MPTET", "REET", "HTET", "TET", "UGC NET", "CSIR NET", "NET", "SET", "SLET", "JRF",
            "DIPLOMA IN EDUCATION", "DIPLOMA IN ELEMENTARY EDUCATION", "DIPLOMA"
    );

    private QualificationValidator() {}

    public static String validateAndNormalize(String rawQualification, boolean required) {
        if (rawQualification == null || rawQualification.trim().isEmpty()) {
            if (required) {
                throw new BadRequestException("Teacher qualification is required (select or enter valid academic degree(s), e.g., B.Sc., B.Ed.).");
            }
            return null;
        }
        String[] parts = rawQualification.split("[,/+&]");
        if (parts.length == 0) {
            throw new BadRequestException("Please enter at least one valid recognized qualification degree.");
        }
        List<String> normalized = new java.util.ArrayList<>();
        for (String part : parts) {
            String trimmed = part.trim();
            if (trimmed.isEmpty()) continue;
            String upper = trimmed.toUpperCase().replaceAll("\\s+", " ");
            String compact = upper.replace(".", "").trim();
            if (!VALID_DEGREES.contains(upper) && !VALID_DEGREES.contains(compact)) {
                throw new BadRequestException(
                        "Invalid or unrecognized degree '" + trimmed + "'. Use valid degrees such as B.Ed., D.El.Ed., B.A., M.A., B.Sc., M.Sc., B.Com., B.Tech., MCA, Ph.D., CTET."
                );
            }
            normalized.add(trimmed);
        }
        if (normalized.isEmpty()) {
            throw new BadRequestException("Please enter at least one valid recognized qualification degree.");
        }
        return normalized.stream().collect(Collectors.joining(", "));
    }
}
