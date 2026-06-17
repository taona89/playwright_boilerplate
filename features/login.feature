# features/login.feature
# ---------------------------------------------------------------------------
# Gherkin feature file for the Login page.
#
# Tags:
#   @smoke      — fast sanity check, run on every deploy
#   @regression — full scenario set, run on every PR
#
# Writing rules:
#   • Features describe BUSINESS BEHAVIOUR, not UI mechanics
#   • Given = initial context / precondition
#   • When  = the action the user performs
#   • Then  = the observable outcome to assert
# ---------------------------------------------------------------------------

@regression
Feature: Login

  Background:
    Given I am on the login page

  # ── Happy path ─────────────────────────────────────────────────────────────

  @smoke
  Scenario: Successful login with valid credentials
    When I enter username "tomsmith"
    And  I enter password "SuperSecretPassword!"
    And  I click the login button
    Then I should be on the secure area page
    And  I should see the heading "Secure Area"

  @smoke
  Scenario: Success flash message is displayed after login
    When I login with username "tomsmith" and password "SuperSecretPassword!"
    Then I should see a success flash message containing "You logged into a secure area!"

  Scenario: User can logout after a successful login
    When I login with username "tomsmith" and password "SuperSecretPassword!"
    And  I click the logout link
    Then I should be on the login page

  # ── Sad paths (data-driven) ────────────────────────────────────────────────

  Scenario Outline: Failed login with invalid credentials
    When I enter username "<username>"
    And  I enter password "<password>"
    And  I click the login button
    Then I should see an error flash message
    And  the URL should not contain "/secure"

    Examples:
      | username    | password          |
      | wronguser   | wrongpass         |
      | tomsmith    | wrongpassword     |
      |             |                   |

  # ── UI presence ────────────────────────────────────────────────────────────

  @smoke
  Scenario: Login page displays required form fields
    Then the username field should be visible
    And  the password field should be visible
    And  the submit button should be visible
