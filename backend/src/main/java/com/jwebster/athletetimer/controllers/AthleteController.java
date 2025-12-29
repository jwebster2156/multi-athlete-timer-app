package com.jwebster.athletetimer.controllers;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@CrossOrigin(origins = "http://localhost:4200")
@RestController
@RequestMapping("/api/athletes")
public class AthleteController {

    // Inject athleteRepository dependency
    private final AthleteRepository athleteRepository;

    public AthleteController(AthleteRepository athleteRepository) {
        this.athleteRepository = athleteRepository;
    }

    // Get all athletes from database
    @GetMapping
    public List<Athlete> getAllAthletes() {
        return athleteRepository.findAll();
    }

    // Get a single athlete using id
    @GetMapping("/{id}")
    public Athlete getAthlete(@PathVariable Long id) {
        return athleteRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Athlete with id " + id + " not found."));
    }

    // Save new athlete to database
    @PostMapping
    public Athlete addAthlete(@Valid @RequestBody Athlete athlete) {
        return athleteRepository.save(athlete);
    }

    // Delete a single athlete using id
    @DeleteMapping("/{id}")
    public void deleteAthleteById(@PathVariable Long id) {
        athleteRepository.deleteById(id);
    }

    // Delete all athletes from database
    @DeleteMapping()
    public void deleteAllAthletes() {
        athleteRepository.deleteAll();
    }

    @PutMapping("/{id}")
    public Athlete updateAthleteById(@PathVariable Long id, @RequestBody Athlete updatedAthlete) {
        Athlete existingAthlete = athleteRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Athlete with id " + id + " not found."));

        existingAthlete.setFirstName(updatedAthlete.getFirstName());
        existingAthlete.setLastName(updatedAthlete.getLastName());
        existingAthlete.setGender(updatedAthlete.getGender());

        return athleteRepository.save(existingAthlete);
    }
}
