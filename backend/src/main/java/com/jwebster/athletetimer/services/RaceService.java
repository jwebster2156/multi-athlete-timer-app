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

    private Race initializeRaceGraph(Race race) {
        for (Performance perf : race.getPerformances()) {
            perf.getLaps().size();
            if (perf.getAthlete() != null && perf.getAthlete().getTeam() != null) {
                perf.getAthlete().getTeam().getName();
            }
        }
        return race;
    }

    @Transactional(readOnly = true)
    public List<Race> getAllRaces(String ownerId) {
        List<Race> races = raceRepository.findByOwnerIdOrderByStartTimeDesc(ownerId);
        races.forEach(this::initializeRaceGraph);
        return races;
    }

    @Transactional(readOnly = true)
    public Race getRaceById(Long id, String ownerId) {
        Race race = raceRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Result with id " + id + " not found."));
        return initializeRaceGraph(race);
    }

    @Transactional
    public void deleteRaceById(Long id, String ownerId) {
        Race race = raceRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Result with id " + id + " not found."));
        raceRepository.delete(race);
    }

    private Performance buildPerformance(PerformanceSubmissionDTO perfDTO, Race race, String ownerId) {
        Performance performance = new Performance();
        performance.setRace(race);

        if (perfDTO.getAthleteId() != null) {
            Athlete athlete = athleteRepository.findByIdAndOwnerId(perfDTO.getAthleteId(), ownerId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete not found with ID: " + perfDTO.getAthleteId()));
            performance.setAthlete(athlete);
            performance.setGuestName(null);
        } else {
            String trimmedGuest = perfDTO.getGuestName() != null ? perfDTO.getGuestName().trim() : "";
            if (trimmedGuest.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Performance must specify either an athleteId or a guestName.");
            }
            performance.setAthlete(null);
            performance.setGuestName(trimmedGuest);
        }

        performance.setTotalTimeMillis(perfDTO.getTotalTimeMillis());
        performance.setLaps(perfDTO.getLaps() != null ? new ArrayList<>(perfDTO.getLaps()) : new ArrayList<>());
        performance.setRelayGroupId(perfDTO.getRelayGroupId());
        performance.setRelayLeg(perfDTO.getRelayLeg());
        performance.setRelayTotalLegs(perfDTO.getRelayTotalLegs());
        return performance;
    }

    @Transactional
    public Race updateRace(Long id, RaceSubmissionDTO raceDTO, String ownerId) {
        Race race = raceRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Result with id " + id + " not found."));

        race.setRaceName(raceDTO.getRaceName());
        race.setStartTime(raceDTO.getStartTime());
        race.getPerformances().clear();
        raceRepository.saveAndFlush(race);

        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            race.getPerformances().add(buildPerformance(perfDTO, race, ownerId));
        }

        return initializeRaceGraph(raceRepository.save(race));
    }

    @Transactional
    public Race submitRaceResults(RaceSubmissionDTO raceDTO, String ownerId) {
        Race race = new Race(raceDTO.getRaceName(), raceDTO.getStartTime());
        race.setOwnerId(ownerId);
        race = raceRepository.save(race);

        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            performanceRepository.save(buildPerformance(perfDTO, race, ownerId));
        }

        return initializeRaceGraph(raceRepository.findByIdAndOwnerId(race.getId(), ownerId).orElse(race));
    }
}
