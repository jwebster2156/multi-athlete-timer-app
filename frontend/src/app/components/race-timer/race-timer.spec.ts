import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RaceTimer } from './race-timer';

describe('RaceTimer', () => {
  let component: RaceTimer;
  let fixture: ComponentFixture<RaceTimer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RaceTimer]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RaceTimer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
