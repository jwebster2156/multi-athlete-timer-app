package com.jwebster.athletetimer.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Performance {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "athlete_id")
    private Athlete athlete;

    private String guestName;

    @ManyToOne
    @JoinColumn(name = "race_id")
    @JsonBackReference
    private Race race;

    private Long totalTimeMillis;

    @ElementCollection
    @OrderColumn(name = "lap_index")
    private List<Long> laps = new ArrayList<>();

    private Integer relayGroupId;
    private Integer relayLeg;
    private Integer relayTotalLegs;

    public Performance(Athlete athlete, Race race, Long totalTimeMillis, List<Long> laps) {
        this(athlete, race, totalTimeMillis, laps, null, null, null);
    }

    public Performance(
            Athlete athlete,
            Race race,
            Long totalTimeMillis,
            List<Long> laps,
            Integer relayGroupId,
            Integer relayLeg,
            Integer relayTotalLegs
    ) {
        this.athlete = athlete;
        this.race = race;
        this.totalTimeMillis = totalTimeMillis;
        this.laps = (laps != null) ? laps : new ArrayList<>();
        this.relayGroupId = relayGroupId;
        this.relayLeg = relayLeg;
        this.relayTotalLegs = relayTotalLegs;
    }

    @Override
    public String toString() {
        return "Performance{" +
                "id=" + id +
                ", totalTimeMillis=" + totalTimeMillis +
                ", laps=" + laps +
                '}';
    }
}
