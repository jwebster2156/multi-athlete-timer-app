package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.dtos.RaceSubmissionDTO;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.services.RaceService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/races")
public class RaceController {

    private final RaceService raceService;

    public RaceController(RaceService raceService) {
        this.raceService = raceService;
    }

    @GetMapping
    public List<Race> getAllRaces(@AuthenticationPrincipal Jwt jwt) {
        return raceService.getAllRaces(jwt.getSubject());
    }

    @GetMapping("/{id}")
    public Race getRaceById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return raceService.getRaceById(id, jwt.getSubject());
    }

    @PostMapping
    public Race submitResults(
            @Valid @RequestBody RaceSubmissionDTO raceSubmissionDTO,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return raceService.submitRaceResults(raceSubmissionDTO, jwt.getSubject());
    }

    @PutMapping("/{id}")
    public Race updateRace(
            @PathVariable Long id,
            @Valid @RequestBody RaceSubmissionDTO raceSubmissionDTO,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return raceService.updateRace(id, raceSubmissionDTO, jwt.getSubject());
    }

    @DeleteMapping("/{id}")
    public void deleteRaceById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        raceService.deleteRaceById(id, jwt.getSubject());
    }
}
