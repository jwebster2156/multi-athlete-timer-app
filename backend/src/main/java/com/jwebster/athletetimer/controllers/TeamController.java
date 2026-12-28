package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Team;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.TeamRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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
    public List<Team> getAllTeams() {
        return teamRepository.findAll();
    }

    @PostMapping
    public Team addTeam(@Valid @RequestBody Team team) {
        String trimmedName = team.getName().trim();
        if (teamRepository.existsByNameIgnoreCase(trimmedName)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Team '" + trimmedName + "' already exists.");
        }
        team.setName(trimmedName);
        if (team.getColor() == null || team.getColor().isBlank()) {
            team.setColor("#0d6efd");
        }
        return teamRepository.save(team);
    }

    @PutMapping("/{id}")
    public Team updateTeamById(@PathVariable Long id, @Valid @RequestBody Team updatedTeam) {
        Team existingTeam = teamRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team with id " + id + " not found."));

        String trimmedName = updatedTeam.getName().trim();
        if (!existingTeam.getName().equalsIgnoreCase(trimmedName) && teamRepository.existsByNameIgnoreCase(trimmedName)) {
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
    public void deleteTeamById(@PathVariable Long id) {
        Team team = teamRepository.findById(id)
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
