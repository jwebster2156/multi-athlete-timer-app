package com.jwebster.athletetimer.services;

import com.jwebster.athletetimer.dtos.PerformanceSubmissionDTO;
import com.jwebster.athletetimer.dtos.RaceSubmissionDTO;
import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Performance;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.PerformanceRepository;
import com.jwebster.athletetimer.repositories.RaceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

@Service
public class RaceService {

    private final AthleteRepository athleteRepository;
    private final PerformanceRepository performanceRepository;
    private final RaceRepository raceRepository;

    public RaceService(
            AthleteRepository athleteRepository,
            PerformanceRepository performanceRepository,
            RaceRepository raceRepository
    ) {
        this.athleteRepository = athleteRepository;
        this.performanceRepository = performanceRepository;
        this.raceRepository = raceRepository;
    }

    public List<Race> getAllRaces() {
        return raceRepository.findAllByOrderByStartTimeDesc();
    }

    public Race getRaceById(Long id) {
        return raceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Race with id " + id + " not found."));
    }

    @Transactional
    public void deleteRaceById(Long id) {
        if (!raceRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Race with id " + id + " not found.");
        }
        raceRepository.deleteById(id);
    }

    @Transactional
    public Race updateRace(Long id, RaceSubmissionDTO raceDTO) {
        Race race = raceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Race with id " + id + " not found."));

        race.setRaceName(raceDTO.getRaceName());
        race.setStartTime(raceDTO.getStartTime());
        race.getPerformances().clear();
        raceRepository.saveAndFlush(race);

        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            Athlete athlete = athleteRepository.findById(perfDTO.getAthleteId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete not found with ID: " + perfDTO.getAthleteId()));

            Performance performance = new Performance();
            performance.setAthlete(athlete);
            performance.setRace(race);
            performance.setTotalTimeMillis(perfDTO.getTotalTimeMillis());
            performance.setLaps(perfDTO.getLaps() != null ? new ArrayList<>(perfDTO.getLaps()) : new ArrayList<>());
            performance.setRelayGroupId(perfDTO.getRelayGroupId());
            performance.setRelayLeg(perfDTO.getRelayLeg());
            performance.setRelayTotalLegs(perfDTO.getRelayTotalLegs());

            race.getPerformances().add(performance);
        }

        return raceRepository.save(race);
    }

    @Transactional
    public Race submitRaceResults(RaceSubmissionDTO raceDTO) {
        Race race = new Race(raceDTO.getRaceName(), raceDTO.getStartTime());
        race = raceRepository.save(race);

        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            Athlete athlete = athleteRepository.findById(perfDTO.getAthleteId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete not found with ID: " + perfDTO.getAthleteId()));

            Performance performance = new Performance();
            performance.setAthlete(athlete);
            performance.setRace(race);
            performance.setTotalTimeMillis(perfDTO.getTotalTimeMillis());
            performance.setLaps(perfDTO.getLaps() != null ? new ArrayList<>(perfDTO.getLaps()) : new ArrayList<>());
            performance.setRelayGroupId(perfDTO.getRelayGroupId());
            performance.setRelayLeg(perfDTO.getRelayLeg());
            performance.setRelayTotalLegs(perfDTO.getRelayTotalLegs());

            performanceRepository.save(performance);
        }

        return raceRepository.findById(race.getId()).orElse(race);
    }
}
