package com.rural.attendance.dto;

import java.util.ArrayList;
import java.util.List;

public class StudentImportResultDto {
    private int totalRows;
    private int importedCount;
    private int skippedCount;
    private List<StudentDto> importedStudents = new ArrayList<>();
    private List<String> errors = new ArrayList<>();

    public StudentImportResultDto() {}

    public int getTotalRows() { return totalRows; }
    public void setTotalRows(int totalRows) { this.totalRows = totalRows; }

    public int getImportedCount() { return importedCount; }
    public void setImportedCount(int importedCount) { this.importedCount = importedCount; }

    public int getSkippedCount() { return skippedCount; }
    public void setSkippedCount(int skippedCount) { this.skippedCount = skippedCount; }

    public List<StudentDto> getImportedStudents() { return importedStudents; }
    public void setImportedStudents(List<StudentDto> importedStudents) { this.importedStudents = importedStudents; }

    public List<String> getErrors() { return errors; }
    public void setErrors(List<String> errors) { this.errors = errors; }
}
