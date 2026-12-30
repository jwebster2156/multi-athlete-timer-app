package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.dtos.AthletePerformanceDTO;
import com.jwebster.athletetimer.dtos.RosterImportResultDTO;
import com.jwebster.athletetimer.dtos.RosterImportRowDTO;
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
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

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

    private static final int MAX_IMPORT_ROWS = 500;
    private static final String[] DEFAULT_TEAM_COLORS = {
            "#0d6efd", "#198754", "#dc3545", "#ffc107",
            "#0dcaf0", "#6f42c1", "#fd7e14", "#20c997"
    };

    private static String normalizeAthleteKey(String firstName, String lastName, String teamName) {
        String first = firstName == null ? "" : firstName.trim().toLowerCase(Locale.ROOT);
        String last = lastName == null ? "" : lastName.trim().toLowerCase(Locale.ROOT);
        String team = teamName == null ? "" : teamName.trim().toLowerCase(Locale.ROOT);
        return first + "|" + last + "|" + team;
    }

    @PostMapping
    public Athlete addAthlete(@Valid @RequestBody Athlete athlete, @AuthenticationPrincipal Jwt jwt) {
        String ownerId = jwt.getSubject();
        athlete.setOwnerId(ownerId);
        athlete.setTeam(resolveTeam(athlete.getTeam(), ownerId));
        return athleteRepository.save(athlete);
    }

    @PostMapping("/import")
    @Transactional
    public RosterImportResultDTO importAthletes(
            @RequestBody List<RosterImportRowDTO> rows,
            @AuthenticationPrincipal Jwt jwt
    ) {
        if (rows == null || rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No athlete rows provided.");
        }
        if (rows.size() > MAX_IMPORT_ROWS) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "You can import up to " + MAX_IMPORT_ROWS + " athletes at a time."
            );
        }

        String ownerId = jwt.getSubject();

        List<Team> existingTeams = new ArrayList<>(teamRepository.findByOwnerId(ownerId));
        Map<String, Team> teamByLowerName = new HashMap<>();
        for (Team team : existingTeams) {
            teamByLowerName.put(team.getName().trim().toLowerCase(Locale.ROOT), team);
        }

        List<Athlete> existingAthletes = athleteRepository.findByOwnerId(ownerId);
        Set<String> existingKeys = new HashSet<>();
        for (Athlete athlete : existingAthletes) {
            String teamName = athlete.getTeam() != null ? athlete.getTeam().getName() : "";
            existingKeys.add(normalizeAthleteKey(athlete.getFirstName(), athlete.getLastName(), teamName));
        }

        List<Athlete> toSave = new ArrayList<>();
        int skippedCount = 0;
        int createdTeamsCount = 0;
        int colorIndex = existingTeams.size();

        for (RosterImportRowDTO row : rows) {
            if (row == null) {
                skippedCount++;
                continue;
            }
            String firstName = row.getFirstName() == null ? "" : row.getFirstName().trim();
            String lastName = row.getLastName() == null ? "" : row.getLastName().trim();
            String teamName = row.getTeamName() == null ? "" : row.getTeamName().trim();

            if (firstName.isEmpty() || firstName.length() > 30
                    || lastName.isEmpty() || lastName.length() > 30
                    || teamName.length() > 50) {
                skippedCount++;
                continue;
            }

            String key = normalizeAthleteKey(firstName, lastName, teamName);
            if (!existingKeys.add(key)) {
                skippedCount++;
                continue;
            }

            Team team = null;
            if (!teamName.isEmpty()) {
                String teamKey = teamName.toLowerCase(Locale.ROOT);
                team = teamByLowerName.get(teamKey);
                if (team == null) {
                    String color = DEFAULT_TEAM_COLORS[colorIndex % DEFAULT_TEAM_COLORS.length];
                    colorIndex++;
                    Team newTeam = new Team(teamName, color);
                    newTeam.setOwnerId(ownerId);
                    team = teamRepository.save(newTeam);
                    teamByLowerName.put(teamKey, team);
                    existingTeams.add(team);
                    createdTeamsCount++;
                }
            }

            Athlete athlete = new Athlete(firstName, lastName, team);
            athlete.setOwnerId(ownerId);
            toSave.add(athlete);
        }

        if (!toSave.isEmpty()) {
            athleteRepository.saveAll(toSave);
        }

        RosterImportResultDTO result = new RosterImportResultDTO();
        result.setImportedCount(toSave.size());
        result.setSkippedCount(skippedCount);
        result.setCreatedTeamsCount(createdTeamsCount);
        result.setAthletes(athleteRepository.findByOwnerId(ownerId));
        result.setTeams(teamRepository.findByOwnerId(ownerId));
        return result;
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
