package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.dtos.RaceSubmissionDTO;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.services.RaceService;
import org.springframework.web.bind.annotation.*;

@CrossOrigin(origins = "http://localhost:4200")
@RestController
@RequestMapping("/api/races")
public class RaceController {

    // Inject RaceService dependency
    private final RaceService raceService;

    public RaceController(RaceService raceService) {
        this.raceService = raceService;
    }

    // Save race results to database
    @PostMapping
    public Race submitResults(@RequestBody RaceSubmissionDTO raceSubmissionDTO) {
        return raceService.submitRaceResults(raceSubmissionDTO);
    }
}
