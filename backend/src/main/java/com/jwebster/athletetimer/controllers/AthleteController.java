package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.dtos.AthletePerformanceDTO;
import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Performance;
import com.jwebster.athletetimer.entities.Team;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.PerformanceRepository;
import com.jwebster.athletetimer.repositories.TeamRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/athletes")
public class AthleteController {

    private final AthleteRepository athleteRepository;
    private final TeamRepository teamRepository;
    private final PerformanceRepository performanceRepository;

    public AthleteController(
            AthleteRepository athleteRepository,
            TeamRepository teamRepository,
            PerformanceRepository performanceRepository
    ) {
        this.athleteRepository = athleteRepository;
        this.teamRepository = teamRepository;
        this.performanceRepository = performanceRepository;
    }

    private Team resolveTeam(Team incomingTeam) {
        if (incomingTeam == null || incomingTeam.getId() == null) {
            return null;
        }
        return teamRepository.findById(incomingTeam.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team with id " + incomingTeam.getId() + " not found."));
    }

    @GetMapping
    public List<Athlete> getAllAthletes() {
        return athleteRepository.findAll();
    }

    @GetMapping("/{id}")
    public Athlete getAthlete(@PathVariable Long id) {
        return athleteRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found."));
    }

    @GetMapping("/{id}/performances")
    public List<AthletePerformanceDTO> getAthletePerformances(@PathVariable Long id) {
        if (!athleteRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found.");
        }

        List<Performance> performances = performanceRepository.findByAthleteIdOrderByRaceStartTimeDesc(id);
        List<AthletePerformanceDTO> results = new ArrayList<>();

        for (Performance perf : performances) {
            AthletePerformanceDTO dto = new AthletePerformanceDTO();
            dto.setPerformanceId(perf.getId());
            dto.setRaceId(perf.getRace().getId());
            dto.setRaceName(perf.getRace().getRaceName());
            dto.setStartTime(perf.getRace().getStartTime());
            dto.setTotalTimeMillis(perf.getTotalTimeMillis());
            dto.setLaps(perf.getLaps());
            dto.setRelayGroupId(perf.getRelayGroupId());
            dto.setRelayLeg(perf.getRelayLeg());
            dto.setRelayTotalLegs(perf.getRelayTotalLegs());

            if (perf.getRelayGroupId() != null) {
                dto.setRelayLegs(performanceRepository.findByRaceIdAndRelayGroupIdOrderByRelayLegAsc(
                        perf.getRace().getId(),
                        perf.getRelayGroupId()
                ));
            } else {
                dto.setRelayLegs(List.of());
            }

            results.add(dto);
        }

        return results;
    }

    @PostMapping
    public Athlete addAthlete(@Valid @RequestBody Athlete athlete) {
        athlete.setTeam(resolveTeam(athlete.getTeam()));
        return athleteRepository.save(athlete);
    }

    @DeleteMapping("/{id}")
    public void deleteAthleteById(@PathVariable Long id) {
        athleteRepository.deleteById(id);
    }

    @PutMapping("/{id}")
    public Athlete updateAthleteById(@PathVariable Long id, @Valid @RequestBody Athlete updatedAthlete) {
        Athlete existingAthlete = athleteRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found."));

        existingAthlete.setFirstName(updatedAthlete.getFirstName());
        existingAthlete.setLastName(updatedAthlete.getLastName());
        existingAthlete.setTeam(resolveTeam(updatedAthlete.getTeam()));

        return athleteRepository.save(existingAthlete);
    }
}
