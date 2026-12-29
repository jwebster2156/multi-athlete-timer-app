package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Athlete;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AthleteRepository extends JpaRepository<Athlete, Long> {
    List<Athlete> findByOwnerId(String ownerId);
    Optional<Athlete> findByIdAndOwnerId(Long id, String ownerId);
    boolean existsByIdAndOwnerId(Long id, String ownerId);
}
