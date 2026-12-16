package com.rural.attendance.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class LeaveReviewRequest {
    @NotNull(message = "Approval decision is required")
    private Boolean approved;

    @Size(max = 255, message = "Review remarks cannot exceed 255 characters")
    private String reviewRemarks;

    public LeaveReviewRequest() {}

    public Boolean getApproved() { return approved; }
    public void setApproved(Boolean approved) { this.approved = approved; }

    public String getReviewRemarks() { return reviewRemarks; }
    public void setReviewRemarks(String reviewRemarks) { this.reviewRemarks = reviewRemarks; }
}
