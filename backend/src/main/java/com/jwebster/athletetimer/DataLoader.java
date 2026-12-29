package com.jwebster.athletetimer;

import com.jwebster.athletetimer.entities.Athlete;
import com.jwebster.athletetimer.entities.Performance;
import com.jwebster.athletetimer.entities.Race;
import com.jwebster.athletetimer.entities.Team;
import com.jwebster.athletetimer.repositories.AthleteRepository;
import com.jwebster.athletetimer.repositories.PerformanceRepository;
import com.jwebster.athletetimer.repositories.RaceRepository;
import com.jwebster.athletetimer.repositories.TeamRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;


@Component
@Profile("!prod")
public class DataLoader implements CommandLineRunner {

    private final AthleteRepository athleteRepository;
    private final RaceRepository raceRepository;
    private final PerformanceRepository performanceRepository;
    private final TeamRepository teamRepository;

    public DataLoader(
            AthleteRepository athleteRepository,
            RaceRepository raceRepository,
            PerformanceRepository performanceRepository,
            TeamRepository teamRepository
    ) {
        this.athleteRepository = athleteRepository;
        this.raceRepository = raceRepository;
        this.performanceRepository = performanceRepository;
        this.teamRepository = teamRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        if (teamRepository.count() == 0) {
            teamRepository.saveAll(List.of(
                    new Team("Men's Team", "#0d6efd"),
                    new Team("Women's Team", "#dc3545")
            ));
        }

        if (athleteRepository.count() == 0) {
            List<Team> teams = teamRepository.findAll();
            Team mensTeam = teams.get(0);
            Team womensTeam = teams.get(1);

            // Create 10 athletes
            List<Athlete> athletes = List.of(
                    new Athlete("Usain", "Bolt", mensTeam),
                    new Athlete("Florence", "Griffith-Joyner", womensTeam),
                    new Athlete("Eliud", "Kipchoge", mensTeam),
                    new Athlete("Faith", "Kipyegon", womensTeam),
                    new Athlete("Noah", "Lyles", mensTeam),
                    new Athlete("Sha'Carri", "Richardson", womensTeam),
                    new Athlete("Jakob", "Ingebrigtsen", mensTeam),
                    new Athlete("Sifan", "Hassan", womensTeam),
                    new Athlete("Wayde", "van Niekerk", mensTeam),
                    new Athlete("Sydney", "McLaughlin-Levrone", womensTeam)
            );
            athleteRepository.saveAll(athletes);
        }

        if (raceRepository.count() == 0) {
            // 1. Define the Races
            Race dash = new Race("Olympic 100m Final", LocalDateTime.now().minusDays(5));
            Race fullLap = new Race("Diamond League 400m", LocalDateTime.now().minusDays(3));
            Race middleDist = new Race("World Champ 1500m", LocalDateTime.now().minusDays(1));
            Race longDist = new Race("Grand Prix 5000m", LocalDateTime.now().minusHours(6));
            Race mixedRelay = new Race("4x400m Mixed Relay", LocalDateTime.now().minusHours(2));
            Race mens4x800 = new Race("Men's 4x800m Relay", LocalDateTime.now().minusMinutes(30));

            raceRepository.saveAll(List.of(dash, fullLap, middleDist, longDist, mixedRelay, mens4x800));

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

            // --- GROUP D: 4x400m MIXED RELAY (1 lap each) ---
            List<Integer> relayOrder = List.of(0, 9, 8, 5); // Bolt, McLaughlin, van Niekerk, Richardson
            List<List<Long>> relaySplits = List.of(
                    List.of(45200L),
                    List.of(49400L),
                    List.of(43800L),
                    List.of(50000L)
            );
            for (int legIdx = 0; legIdx < relayOrder.size(); legIdx++) {
                List<Long> laps = relaySplits.get(legIdx);
                long total = laps.stream().mapToLong(Long::longValue).sum();
                performanceRepository.save(new Performance(
                        all.get(relayOrder.get(legIdx)),
                        mixedRelay,
                        total,
                        laps,
                        1,
                        legIdx + 1,
                        relayOrder.size()
                ));
            }

            // --- GROUP E: MEN'S 4x800m RELAY (2 laps each) ---
            List<Integer> mens800Order = List.of(2, 6, 8, 4); // Kipchoge, Ingebrigtsen, van Niekerk, Lyles
            List<List<Long>> mens800Splits = List.of(
                    List.of(58200L, 59400L),
                    List.of(55100L, 56300L),
                    List.of(57800L, 59100L),
                    List.of(59500L, 62400L)
            );
            for (int legIdx = 0; legIdx < mens800Order.size(); legIdx++) {
                List<Long> laps = mens800Splits.get(legIdx);
                long total = laps.stream().mapToLong(Long::longValue).sum();
                performanceRepository.save(new Performance(
                        all.get(mens800Order.get(legIdx)),
                        mens4x800,
                        total,
                        laps,
                        1,
                        legIdx + 1,
                        mens800Order.size()
                ));
            }

            System.out.println("Database Seeded: Realistic Track Crossovers established.");
        }
    }

    // Helper method to keep the code clean
    private void savePerformance(Athlete a, Race r, List<Long> laps) {
        Long total = laps.stream().mapToLong(Long::longValue).sum();
        performanceRepository.save(new Performance(a, r, total, laps));
    }
}

