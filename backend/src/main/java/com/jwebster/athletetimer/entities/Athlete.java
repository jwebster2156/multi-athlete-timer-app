package com.jwebster.athletetimer.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Athlete {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id")
    @JsonIgnore
    private String ownerId;

    @NotBlank(message = "First name field cannot be blank")
    @Size(min = 1, max = 30, message = "First name must be between 1 and 30 characters long")
    private String firstName;

    @NotBlank(message = "Last name field cannot be blank")
    @Size(min = 1, max = 30, message = "Last name must be between 1 and 30 characters long")
    private String lastName;

    @ManyToOne
    @JoinColumn(name = "team_id")
    private Team team;

    @OneToMany(mappedBy = "athlete", cascade = CascadeType.ALL)
    @JsonIgnore
    private List<Performance> performances = new ArrayList<>();


    public Athlete(String firstName, String lastName, Team team) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.team = team;
    }

    @Override
    public String toString() {
        return "Athlete{" +
                "id=" + id +
                ", firstName='" + firstName + '\'' +
                ", lastName='" + lastName + '\'' +
                ", team=" + (team != null ? team.getName() : "No Team") +
                '}';
    }
}
