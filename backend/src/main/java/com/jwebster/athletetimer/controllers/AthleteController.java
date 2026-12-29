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
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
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

    private Team resolveTeam(Team incomingTeam, String ownerId) {
        if (incomingTeam == null || incomingTeam.getId() == null) {
            return null;
        }
        return teamRepository.findByIdAndOwnerId(incomingTeam.getId(), ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team with id " + incomingTeam.getId() + " not found."));
    }

    @GetMapping
    public List<Athlete> getAllAthletes(@AuthenticationPrincipal Jwt jwt) {
        return athleteRepository.findByOwnerId(jwt.getSubject());
    }

    @GetMapping("/{id}")
    public Athlete getAthlete(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return athleteRepository.findByIdAndOwnerId(id, jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found."));
    }

    @GetMapping("/{id}/performances")
    @Transactional(readOnly = true)
    public List<AthletePerformanceDTO> getAthletePerformances(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String ownerId = jwt.getSubject();
        if (!athleteRepository.existsByIdAndOwnerId(id, ownerId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found.");
        }

        List<Performance> performances = performanceRepository.findByAthleteIdAndRaceOwnerIdOrderByRaceStartTimeDesc(id, ownerId);
        List<AthletePerformanceDTO> results = new ArrayList<>();

        for (Performance perf : performances) {
            AthletePerformanceDTO dto = new AthletePerformanceDTO();
            dto.setPerformanceId(perf.getId());
            dto.setRaceId(perf.getRace().getId());
            dto.setRaceName(perf.getRace().getRaceName());
            dto.setStartTime(perf.getRace().getStartTime());
            dto.setTotalTimeMillis(perf.getTotalTimeMillis());
            dto.setLaps(new ArrayList<>(perf.getLaps()));
            dto.setRelayGroupId(perf.getRelayGroupId());
            dto.setRelayLeg(perf.getRelayLeg());
            dto.setRelayTotalLegs(perf.getRelayTotalLegs());

            if (perf.getRelayGroupId() != null) {
                List<Performance> relayLegs = performanceRepository.findByRaceIdAndRaceOwnerIdAndRelayGroupIdOrderByRelayLegAsc(
                        perf.getRace().getId(),
                        ownerId,
                        perf.getRelayGroupId()
                );
                for (Performance leg : relayLegs) {
                    leg.getLaps().size();
                }
                dto.setRelayLegs(relayLegs);
            } else {
                dto.setRelayLegs(List.of());
            }

            results.add(dto);
        }

        return results;
    }

    @PostMapping
    public Athlete addAthlete(@Valid @RequestBody Athlete athlete, @AuthenticationPrincipal Jwt jwt) {
        String ownerId = jwt.getSubject();
        athlete.setOwnerId(ownerId);
        athlete.setTeam(resolveTeam(athlete.getTeam(), ownerId));
        return athleteRepository.save(athlete);
    }

    @DeleteMapping("/{id}")
    public void deleteAthleteById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        Athlete existingAthlete = athleteRepository.findByIdAndOwnerId(id, jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found."));
        athleteRepository.delete(existingAthlete);
    }

    @PutMapping("/{id}")
    public Athlete updateAthleteById(
            @PathVariable Long id,
            @Valid @RequestBody Athlete updatedAthlete,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String ownerId = jwt.getSubject();
        Athlete existingAthlete = athleteRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Athlete with id " + id + " not found."));

        existingAthlete.setFirstName(updatedAthlete.getFirstName());
        existingAthlete.setLastName(updatedAthlete.getLastName());
        existingAthlete.setTeam(resolveTeam(updatedAthlete.getTeam(), ownerId));

        return athleteRepository.save(existingAthlete);
    }
}
