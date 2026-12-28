package com.jwebster.athletetimer.dtos;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class PerformanceSubmissionDTO {

    @NotNull(message = "Athlete ID cannot be null")
    private Long athleteId;

    private List<@NotNull(message = "Lap time cannot be null") @PositiveOrZero(message = "Lap time must be zero or positive") Long> laps;

    @NotNull(message = "Total time cannot be null")
    @PositiveOrZero(message = "Total time must be zero or positive")
    private Long totalTimeMillis;

    private Integer relayGroupId;
    private Integer relayLeg;
    private Integer relayTotalLegs;
}
