package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Performance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PerformanceRepository extends JpaRepository<Performance, Long> {
    List<Performance> findByAthleteIdAndRaceOwnerIdOrderByRaceStartTimeDesc(Long athleteId, String ownerId);
    List<Performance> findByRaceIdAndRaceOwnerIdAndRelayGroupIdOrderByRelayLegAsc(Long raceId, String ownerId, Integer relayGroupId);
}
