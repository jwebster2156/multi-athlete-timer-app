package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Team;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.TeamRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/teams")
public class TeamController {

    private final TeamRepository teamRepository;
    private final AthleteRepository athleteRepository;

    public TeamController(TeamRepository teamRepository, AthleteRepository athleteRepository) {
        this.teamRepository = teamRepository;
        this.athleteRepository = athleteRepository;
    }

    @GetMapping
    public List<Team> getAllTeams(@AuthenticationPrincipal Jwt jwt) {
        return teamRepository.findByOwnerId(jwt.getSubject());
    }

    @PostMapping
    public Team addTeam(@Valid @RequestBody Team team, @AuthenticationPrincipal Jwt jwt) {
        String ownerId = jwt.getSubject();
        String trimmedName = team.getName().trim();
        if (teamRepository.existsByOwnerIdAndNameIgnoreCase(ownerId, trimmedName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Team '" + trimmedName + "' already exists.");
        }
        team.setOwnerId(ownerId);
        team.setName(trimmedName);
        if (team.getColor() == null || team.getColor().isBlank()) {
            team.setColor("#0d6efd");
        }
        return teamRepository.save(team);
    }

    @PutMapping("/{id}")
    public Team updateTeamById(
            @PathVariable Long id,
            @Valid @RequestBody Team updatedTeam,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String ownerId = jwt.getSubject();
        Team existingTeam = teamRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team with id " + id + " not found."));

        String trimmedName = updatedTeam.getName().trim();
        if (!existingTeam.getName().equalsIgnoreCase(trimmedName)
                && teamRepository.existsByOwnerIdAndNameIgnoreCase(ownerId, trimmedName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Team '" + trimmedName + "' already exists.");
        }

        existingTeam.setName(trimmedName);
        if (updatedTeam.getColor() != null && !updatedTeam.getColor().isBlank()) {
            existingTeam.setColor(updatedTeam.getColor());
        }
        return teamRepository.save(existingTeam);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void deleteTeamById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        String ownerId = jwt.getSubject();
        Team team = teamRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team with id " + id + " not found."));

        // Detach athletes from this team before deleting it so athletes are preserved
        List<Athlete> members = team.getAthletes();
        for (Athlete athlete : members) {
            athlete.setTeam(null);
            athleteRepository.save(athlete);
        }

        teamRepository.delete(team);
    }
}
