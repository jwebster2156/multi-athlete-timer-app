package com.jwebster.athletetimer;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Gender;
import com.jwebster.athletetimer.entities.Performance;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.PerformanceRepository;
import com.jwebster.athletetimer.repositories.RaceRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;


@Component
public class DataLoader implements CommandLineRunner {

    private final AthleteRepository athleteRepository;
    private final RaceRepository raceRepository;
    private final PerformanceRepository performanceRepository;

    public DataLoader(
            AthleteRepository athleteRepository,
            RaceRepository raceRepository,
            PerformanceRepository performanceRepository
    ) {
        this.athleteRepository = athleteRepository;
        this.raceRepository = raceRepository;
        this.performanceRepository = performanceRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        if (athleteRepository.count() == 0) {
            // Create 10 athletes
            List<Athlete> athletes = List.of(
                    new Athlete("Tiger", "Woods", Gender.MALE),
                    new Athlete("Lewis", "Hamilton", Gender.MALE),
                    new Athlete("Serena", "Williams", Gender.FEMALE),
                    new Athlete("Simone", "Biles", Gender.FEMALE),
                    new Athlete("Lionel", "Messi", Gender.MALE),
                    new Athlete("Naomi", "Osaka", Gender.FEMALE),
                    new Athlete("LeBron", "James", Gender.MALE),
                    new Athlete("Katie", "Ledecky", Gender.FEMALE),
                    new Athlete("Cristiano", "Ronaldo", Gender.MALE),
                    new Athlete("Marta", "Vieira", Gender.FEMALE)
            );
            athleteRepository.saveAll(athletes);
        }

        if (raceRepository.count() == 0) {
            // Create 3 Different Races
            Race sprint = new Race("100m Dash", LocalDateTime.now().minusDays(2));
            Race middleDist = new Race("800m Run", LocalDateTime.now().minusDays(1));
            Race endurance = new Race("5K Championship", LocalDateTime.now());

            raceRepository.saveAll(List.of(sprint, middleDist, endurance));

            List<Athlete> allAthletes = athleteRepository.findAll();

            // Create 20 Performances
            for (int i = 0; i < allAthletes.size(); i++) {
                Athlete a = allAthletes.get(i);

                // Everyone does the 5K (10 performances)
                // 5K has 5 laps
                savePerformance(a, endurance, List.of(300000L, 310000L, 305000L, 290000L, 280000L));

                // Even-indexed athletes do the 100m Dash (5 performances)
                // Sprint has only 1 lap
                if (i % 2 == 0) {
                    savePerformance(a, sprint, List.of(12000L));
                }

                // Odd-indexed athletes do the 800m Run (5 performances)
                // 800m has 2 laps
                if (i % 2 != 0) {
                    savePerformance(a, middleDist, List.of(58000L, 62000L));
                }
            }
            System.out.println("Database Seeded: 3 Races, 10 Athletes, 20 Performances.");
        }
    }

    // Helper method to keep the code clean
    private void savePerformance(Athlete a, Race r, List<Long> laps) {
        Long total = laps.stream().mapToLong(Long::longValue).sum();
        performanceRepository.save(new Performance(a, r, total, laps));
    }
}

