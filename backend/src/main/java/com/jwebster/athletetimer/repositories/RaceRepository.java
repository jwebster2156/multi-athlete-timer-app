package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Race;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RaceRepository extends JpaRepository<Race, Long> {
    List<Race> findAllByOrderByStartTimeDesc();
}
