package com.jwebster.athletetimer;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Gender;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;


@Component
public class DataLoader implements CommandLineRunner {

    private final AthleteRepository athleteRepository;

    public DataLoader(AthleteRepository athleteRepository) {
        this.athleteRepository = athleteRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        if (athleteRepository.count() == 0) {
            athleteRepository.save(new Athlete("Justin", "Webster", Gender.MALE));
            athleteRepository.save(new Athlete("Lewis", "Hamilton", Gender.MALE));
            athleteRepository.save(new Athlete("Serena", "Williams", Gender.FEMALE));
        }
    }
}
