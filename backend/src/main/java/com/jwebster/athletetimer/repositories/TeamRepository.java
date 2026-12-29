package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Team;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TeamRepository extends JpaRepository<Team, Long> {
    List<Team> findByOwnerId(String ownerId);
    Optional<Team> findByIdAndOwnerId(Long id, String ownerId);
    boolean existsByOwnerIdAndNameIgnoreCase(String ownerId, String name);
}
