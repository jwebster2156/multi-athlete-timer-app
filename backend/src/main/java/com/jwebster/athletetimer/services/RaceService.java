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

    private Performance buildPerformance(PerformanceSubmissionDTO perfDTO, Race race) {
        Performance performance = new Performance();
        performance.setRace(race);

        if (perfDTO.getAthleteId() != null) {
            Athlete athlete = athleteRepository.findById(perfDTO.getAthleteId())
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
    public Race updateRace(Long id, RaceSubmissionDTO raceDTO) {
        Race race = raceRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Race with id " + id + " not found."));

        race.setRaceName(raceDTO.getRaceName());
        race.setStartTime(raceDTO.getStartTime());
        race.getPerformances().clear();
        raceRepository.saveAndFlush(race);

        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            race.getPerformances().add(buildPerformance(perfDTO, race));
        }

        return raceRepository.save(race);
    }

    @Transactional
    public Race submitRaceResults(RaceSubmissionDTO raceDTO) {
        Race race = new Race(raceDTO.getRaceName(), raceDTO.getStartTime());
        race = raceRepository.save(race);

        for (PerformanceSubmissionDTO perfDTO : raceDTO.getPerformances()) {
            performanceRepository.save(buildPerformance(perfDTO, race));
        }

        return raceRepository.findById(race.getId()).orElse(race);
    }
}
