# features/checkboxes.feature
# ---------------------------------------------------------------------------
# BDD scenarios for the Checkboxes page.
# Demonstrates a second feature file and how tags work across features.
# ---------------------------------------------------------------------------

@regression
Feature: Checkboxes

  Background:
    Given I am on the checkboxes page

  # ── Default state ──────────────────────────────────────────────────────────

  @smoke
  Scenario: Default checkbox states on page load
    Then checkbox 1 should be unchecked
    And  checkbox 2 should be checked

  # ── Checking ───────────────────────────────────────────────────────────────

  Scenario: Checking an unchecked checkbox
    When I check checkbox 1
    Then checkbox 1 should be checked

  # ── Unchecking ─────────────────────────────────────────────────────────────

  Scenario: Unchecking a checked checkbox
    When I uncheck checkbox 2
    Then checkbox 2 should be unchecked

  # ── Multiple changes ───────────────────────────────────────────────────────

  Scenario: Checking all checkboxes
    When I check checkbox 1
    Then checkbox 1 should be checked
    And  checkbox 2 should be checked

  Scenario: Unchecking all checkboxes
    When I uncheck checkbox 2
    Then checkbox 1 should be unchecked
    And  checkbox 2 should be unchecked
