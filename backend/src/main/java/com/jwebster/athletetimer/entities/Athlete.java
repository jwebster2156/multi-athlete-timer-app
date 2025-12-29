package com.jwebster.athletetimer.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Entity
@Data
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

    public Athlete(String firstName, String lastName, Gender gender) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.gender = gender;
    }

    public Athlete() {}
}
