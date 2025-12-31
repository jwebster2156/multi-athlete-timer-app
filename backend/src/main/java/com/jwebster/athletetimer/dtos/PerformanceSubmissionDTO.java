package com.jwebster.athletetimer.dtos;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class PerformanceSubmissionDTO {
    private Long athleteId;
    private List<Long> laps;
    private Long totalTimeMillis;
}
