package com.jwebster.athletetimer.services;

import com.jwebster.athletetimer.dtos.PerformanceSubmissionDTO;
import com.jwebster.athletetimer.dtos.RaceSubmissionDTO;
import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Performance;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.PerformanceRepository;
import com.jwebster.athletetimer.repositories.RaceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;

@Service
public class RaceService {

    @Autowired
    private AthleteRepository athleteRepository;

    @Autowired
    private PerformanceRepository performanceRepository;

    @Autowired
    private RaceRepository raceRepository;

    @Transactional
    public Race submitRaceResults(RaceSubmissionDTO raceDTO) {
        // Create race object and transfer data from DTO to entity
        Race race = new Race(raceDTO.getRaceName(), raceDTO.getStartTime());

        // Save race now in order to auto-generate an id. Race object has an id after this step.
        race = raceRepository.save(race);

        // Loop through each performance in race DTO, transfer data from performance DTO to performance entity
        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            // Each performance must be linked to an athlete. Get athlete from DTO.
            Athlete athlete = athleteRepository.findById(perfDTO.getAthleteId())
                    .orElseThrow(() -> new RuntimeException("Athlete not found with ID: " + perfDTO.getAthleteId()));

            // Create a new performance object and transfer each field over from the DTO to the entity
            Performance performance = new Performance();
            performance.setAthlete(athlete);
            performance.setRace(race);
            performance.setTotalTimeMillis(perfDTO.getTotalTimeMillis());
            // Create a fresh arraylist so that the DTO and the performance object don't point to the same list
            performance.setLaps(new ArrayList<>(perfDTO.getLaps()));

            performanceRepository.save(performance);
        }

        return race;
    }
}
