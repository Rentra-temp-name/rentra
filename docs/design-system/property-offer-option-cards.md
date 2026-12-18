# Property Offer Option Cards

## Current behavior

The landlord enlistment “What does this property offer?” step uses the same option-card treatment as tenant preferences so selection feels consistent across Rentra.

- Yes/no amenities are answered directly by tapping their card.
- Single-choice and multi-choice amenities open the same compact choice dialog. Single-choice allows one option; multi-choice allows several.
- Selected cards use only the Rentra blue outline. Their fill, text, and icons remain unchanged.
- The option cards use the preference-card surface (`#fafafa`), 30px radius, IBM Plex Sans, 96px desktop minimum height (84px on small screens), and a light shadow (`0 2px 7.5px rgb(104 104 104 / 8%)`). Hover increases the shadow without changing the fill.

## Future design revision

Keep the first property-offer card treatment as a future direction to revisit: a stronger visible neutral stroke paired with a light drop shadow, with the blue outline reserved for selection. The user liked that treatment's stroke and soft shadow. Do not apply that alternate treatment now; current cards should stay aligned with the tenant-preference cards until the user asks to revisit them.
