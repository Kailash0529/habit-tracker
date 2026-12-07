package com.habittracker.habit;

import com.habittracker.common.dto.ApiResponse;
import com.habittracker.habit.dto.BackupPayloadDto;
import com.habittracker.habit.dto.BackupRestoreSummaryDto;
import com.habittracker.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/backup")
@RequiredArgsConstructor
@Tag(name = "Backup & Recovery", description = "Personal data export and restore endpoints for users")
public class BackupController {

    private final BackupService backupService;

    @GetMapping("/export")
    @Operation(summary = "Export personal backup", description = "Exports the authenticated user's habits and check-in logs as JSON")
    public ResponseEntity<ApiResponse<BackupPayloadDto>> exportBackup(
            @AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.ok(backupService.exportUserBackup(principal.getId())));
    }

    @PostMapping("/import")
    @Operation(summary = "Restore personal backup", description = "Idempotently restores habits and check-in logs from a JSON backup")
    public ResponseEntity<ApiResponse<BackupRestoreSummaryDto>> importBackup(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody BackupPayloadDto payload) {
        BackupRestoreSummaryDto summary = backupService.importUserBackup(principal.getId(), payload);
        return ResponseEntity.ok(ApiResponse.ok("Backup restored successfully", summary));
    }
}
