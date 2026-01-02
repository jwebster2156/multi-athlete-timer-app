package com.jwebster.athletetimer.dtos;

import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class RaceSubmissionDTO {
    private String raceName;
    private LocalDateTime startTime;
    private List<PerformanceSubmissionDTO> performances;
}
