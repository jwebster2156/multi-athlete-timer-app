package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Race;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RaceRepository extends JpaRepository<Race, Long> {
    List<Race> findByOwnerIdOrderByStartTimeDesc(String ownerId);
    Optional<Race> findByIdAndOwnerId(Long id, String ownerId);
    boolean existsByIdAndOwnerId(Long id, String ownerId);
}
