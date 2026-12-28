package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.dtos.RaceSubmissionDTO;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.services.RaceService;
import jakarta.validation.Valid;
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
    public List<Race> getAllRaces() {
        return raceService.getAllRaces();
    }

    @GetMapping("/{id}")
    public Race getRaceById(@PathVariable Long id) {
        return raceService.getRaceById(id);
    }

    @PostMapping
    public Race submitResults(@Valid @RequestBody RaceSubmissionDTO raceSubmissionDTO) {
        return raceService.submitRaceResults(raceSubmissionDTO);
    }

    @PutMapping("/{id}")
    public Race updateRace(@PathVariable Long id, @Valid @RequestBody RaceSubmissionDTO raceSubmissionDTO) {
        return raceService.updateRace(id, raceSubmissionDTO);
    }

    @DeleteMapping("/{id}")
    public void deleteRaceById(@PathVariable Long id) {
        raceService.deleteRaceById(id);
    }
}
