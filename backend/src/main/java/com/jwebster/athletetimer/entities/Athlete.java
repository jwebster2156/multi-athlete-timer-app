package com.jwebster.athletetimer.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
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

    @NotBlank(message = "First name field cannot be blank")
    @Size(min = 1, max = 30, message = "First name must be between 1 and 30 characters long")
    private String firstName;

    @NotBlank(message = "Last name field cannot be blank")
    @Size(min = 1, max = 30, message = "Last name must be between 1 and 30 characters long")
    private String lastName;

    @NotNull(message = "Gender field cannot be null")
    @Enumerated(EnumType.STRING)
    private Gender gender;

    @OneToMany(mappedBy = "athlete", cascade = CascadeType.ALL)
    @JsonIgnore
    private List<Performance> performances = new ArrayList<>();


    public Athlete(String firstName, String lastName, Gender gender) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.gender = gender;
    }

    @Override
    public String toString() {
        return "Athlete{" +
                "id=" + id +
                ", firstName='" + firstName + '\'' +
                ", lastName='" + lastName + '\'' +
                ", gender=" + gender +
                '}';
    }
}
