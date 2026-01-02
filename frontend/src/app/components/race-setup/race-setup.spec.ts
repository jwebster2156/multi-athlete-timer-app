import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RaceSetup } from './race-setup';

describe('RaceSetup', () => {
  let component: RaceSetup;
  let fixture: ComponentFixture<RaceSetup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RaceSetup]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RaceSetup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
