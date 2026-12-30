package com.jwebster.athletetimer.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class RaceSubmissionDTO {

    @NotBlank(message = "Result name cannot be blank")
    private String raceName;

    @NotNull(message = "Start time cannot be null")
    private LocalDateTime startTime;

    @NotEmpty(message = "Result must include at least one performance")
    @Valid
    private List<PerformanceSubmissionDTO> performances;
}
