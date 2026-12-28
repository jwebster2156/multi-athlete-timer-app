package com.jwebster.athletetimer.dtos;

import com.jwebster.athletetimer.entities.Performance;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class AthletePerformanceDTO {
    private Long performanceId;
    private Long raceId;
    private String raceName;
    private LocalDateTime startTime;
    private Long totalTimeMillis;
    private List<Long> laps;
    private Integer relayGroupId;
    private Integer relayLeg;
    private Integer relayTotalLegs;
    private List<Performance> relayLegs;
}
