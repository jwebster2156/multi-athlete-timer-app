package com.jwebster.athletetimer.repositories;

import com.jwebster.athletetimer.entities.Race;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RaceRepository extends JpaRepository<Race, Long> {
}
