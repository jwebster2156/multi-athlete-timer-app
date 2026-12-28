package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Performance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PerformanceRepository extends JpaRepository<Performance, Long> {
    List<Performance> findByAthleteIdOrderByRaceStartTimeDesc(Long athleteId);
    List<Performance> findByRaceIdAndRelayGroupIdOrderByRelayLegAsc(Long raceId, Integer relayGroupId);
}
