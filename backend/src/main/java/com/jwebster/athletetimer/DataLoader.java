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
                    new Athlete("Usain", "Bolt", Gender.MALE),
                    new Athlete("Florence", "Griffith-Joyner", Gender.FEMALE),
                    new Athlete("Eliud", "Kipchoge", Gender.MALE),
                    new Athlete("Faith", "Kipyegon", Gender.FEMALE),
                    new Athlete("Noah", "Lyles", Gender.MALE),
                    new Athlete("Sha'Carri", "Richardson", Gender.FEMALE),
                    new Athlete("Jakob", "Ingebrigtsen", Gender.MALE),
                    new Athlete("Sifan", "Hassan", Gender.FEMALE),
                    new Athlete("Wayde", "van Niekerk", Gender.MALE),
                    new Athlete("Sydney", "McLaughlin-Levrone", Gender.FEMALE)
            );
            athleteRepository.saveAll(athletes);
        }

        if (raceRepository.count() == 0) {
            // 1. Define the Races
            Race dash = new Race("Olympic 100m Final", LocalDateTime.now().minusDays(5));
            Race fullLap = new Race("Diamond League 400m", LocalDateTime.now().minusDays(3));
            Race middleDist = new Race("World Champ 1500m", LocalDateTime.now().minusDays(1));
            Race longDist = new Race("Grand Prix 5000m", LocalDateTime.now());

            raceRepository.saveAll(List.of(dash, fullLap, middleDist, longDist));

            // Fetch our 10 legend athletes
            List<Athlete> all = athleteRepository.findAll();
            // Indices: 0:Bolt, 1:Flo-Jo, 2:Kipchoge, 3:Kipyegon, 4:Lyles,
            //          5:Richardson, 6:Ingebrigtsen, 7:Hassan, 8:van Niekerk, 9:McLaughlin

            // --- GROUP A: THE SPEEDSTERS (100m & 400m) ---
            // Bolt, Flo-Jo, Lyles, Richardson, van Niekerk, McLaughlin
            List<Integer> speedsters = List.of(0, 1, 4, 5, 8, 9);
            for (int i : speedsters) {
                // Everyone in this group runs the 100m (1 lap/split)
                savePerformance(all.get(i), dash, List.of(10000L + (long)(Math.random() * 500)));

                // Crossover: Only the long-sprinters (van Niekerk & McLaughlin) run the 400m
                if (i == 8 || i == 9) {
                    savePerformance(all.get(i), fullLap, List.of(44000L + (long)(Math.random() * 1000)));
                }
            }

            // --- GROUP B: THE ENGINE ROOM (1500m & 5000m) ---
            // Kipyegon, Ingebrigtsen, Hassan
            List<Integer> milers = List.of(3, 6, 7);
            for (int i : milers) {
                // Everyone in this group runs the 1,500m (approx 4 laps)
                savePerformance(all.get(i), middleDist, List.of(55000L, 58000L, 59000L, 56000L));

                // Everyone in this group also "doubles up" in the 5,000m (12.5 laps, we'll do 5 major splits)
                savePerformance(all.get(i), longDist, List.of(160000L, 162000L, 161000L, 159000L, 150000L));
            }

            // --- GROUP C: THE SPECIALIST (Marathoner in a 5K) ---
            // Kipchoge (Index 2) is a marathoner, but he would realistically race a 5,000m
            savePerformance(all.get(2), longDist, List.of(158000L, 160000L, 160000L, 158000L, 148000L));

            System.out.println("Database Seeded: Realistic Track Crossovers established.");
        }
    }

    // Helper method to keep the code clean
    private void savePerformance(Athlete a, Race r, List<Long> laps) {
        Long total = laps.stream().mapToLong(Long::longValue).sum();
        performanceRepository.save(new Performance(a, r, total, laps));
    }
}

