# Counting molecular properties from structure files in a web page: agreement with PubChem on 1,433 compounds

Mohammed Aflah, 2026. Technical report, not peer reviewed.

## Abstract

A molecule viewer in a web page can count many properties directly from a structure file. This report checks such counts against PubChem on compounds drawn by chance. On a first set of 707 compounds, formula, atom counts, charge and separate parts were always equal, but the number of rotatable bonds agreed for only 87.0%. The disagreements had a pattern: bonds to groups that look the same after a turn. After one correction, a second set of 726 new compounds was drawn, and there the rotatable bonds agreed for 96.8%. Donors and acceptors differ often, because the viewer follows Lipinski's simple definitions and PubChem does not. Counted by atoms as PubChem does, donors agree for 725 of 726. In spite of these differences, the number of broken limits in the rule of five, without logP, was the same for 97.0% of the compounds.

## Introduction

Numbers such as mass, hydrogen bond donors and rotatable bonds are used to judge at a glance whether a compound could be a medicine that is swallowed [1, 2]. Large databases list them, but give only the final value. A viewer that counts them in the open, with the structure beside it, can show where a number comes from.

Such a counter is easy to write and easy to get slightly wrong. The questions here are:

- Do the counts of this viewer agree with those of a large public database?
- Where they do not agree, is it a mistake or a different definition?

## Data

PubChem [3] numbers its compounds. 1,000 numbers between 1 and 200,000 were drawn with a fixed random start, and later another 1,000 with a different one. For each number, the 3D structure file and the listed properties were asked for through PubChem's public interface. 707 and 726 compounds had a 3D file. The others were left out: PubChem computes no 3D shape for salts, large or very flexible compounds and rare elements.

## Method

The viewer reads the atoms and bonds of the file and treats them as a network. No chemistry library is used.

| Number | How it is counted |
|---|---|
| Mass | Sum of standard atomic weights |
| Donors | N-H and O-H bonds, as in Lipinski's rule [1] |
| Acceptors | Nitrogen and oxygen atoms, as in Lipinski's rule [1] |
| Rotatable bonds | Single bonds outside rings between two atoms that each hold another atom besides hydrogen, without amide bonds and bonds beside a triple bond |

**The correction.** In the first set, the viewer counted more rotatable bonds than PubChem for 88 compounds and fewer for 4. Most of the 88 held a group such as CF₃ or a nitro group at the end of the bond. Turning such a group changes nothing that can be seen. The rule now leaves out bonds to a carbon with three equal halogens and to a nitro group.

## Experiments

Because the rule was corrected after looking at the first set, agreement on that set proves little. The second set was drawn afterwards and used once.

## Results

| Number | First set, equal | Second set, equal |
|---|---|---|
| Formula | 707 of 707, 100.0% | 726 of 726, 100.0% |
| Atoms other than hydrogen | 707 of 707, 100.0% | 726 of 726, 100.0% |
| Total charge | 707 of 707, 100.0% | 726 of 726, 100.0% |
| Separate parts | 707 of 707, 100.0% | 726 of 726, 100.0% |
| Mass, to the places PubChem shows | 705 of 707, 99.7% | 724 of 726, 99.7% |
| Rotatable bonds | 684 of 707, 96.7% | 703 of 726, 96.8% |
| Hydrogen bond donors | 615 of 707, 87.0% | 634 of 726, 87.3% |
| Hydrogen bond acceptors | 393 of 707, 55.6% | 400 of 726, 55.1% |

For the first set the table shows the values after the correction. Before it, rotatable bonds agreed for 615 of 707.

**Mass.** Four compounds differ in both sets together. Three hold a heavy form of an element, such as deuterium, which the viewer does not take into account. The fourth is carbon disulfide, where the values differ by 0.02 g/mol.

**Donors.** The viewer gives a higher number for 81 compounds of the second set and a lower one for 11. The first happens because an NH₂ group counts twice here and once at PubChem, the second because PubChem also counts S-H. When donors are counted as nitrogen, oxygen and sulfur atoms that hold hydrogen, 725 of 726 compounds agree.

**Acceptors.** Only 55.1% agree. The two definitions are different: PubChem leaves out some nitrogen atoms and also counts other elements, such as fluorine. No attempt was made to copy its rule.

**Rule of five.** The number of broken limits for mass, donors and acceptors was equal for 704 of 726 compounds.

## Discussion

The simple counts can be trusted. The check found one weak rule, which the older tests with eight well known molecules had not shown, since none of them has such a group. That is an argument for testing on compounds drawn by chance and not only on familiar ones.

Donors and acceptors show how much a plain number hides. Two correct programs disagree on acceptors for almost half of the compounds. A page that prints the number should also print the definition, as this one does.

23 compounds of the second set still differ in rotatable bonds, by at most 2. Their causes were not studied, and they were not used for further corrections.

## Limits

- PubChem's values are computed too. Agreement means equal rules, not truth.
- Only compounds with a computed 3D shape were tested, and only numbers up to 200,000, which are older entries.
- The viewer does not know isotopes and has masses for 27 elements.
- logP was left out, because it cannot be counted.
- The rule of five is a rough guide for swallowed medicines. It says nothing about effect or safety.

## Reproducing this work

With Node.js 22 and no other software:

1. `npm test` runs the counts for eight molecules checked by hand.
2. `node research/check.mjs` and `node research/check.mjs 2` fetch both sets from PubChem again and write `research/first.json` and `research/second.json`. Each takes about a minute and stays below PubChem's limit of five requests a second.

The drawn numbers are fixed, but PubChem changes its entries, so a later run can differ slightly.

## References

1. C. A. Lipinski, F. Lombardo, B. W. Dominy, P. J. Feeney. Experimental and computational approaches to estimate solubility and permeability in drug discovery and development settings. Advanced Drug Delivery Reviews 23, 3-25, 1997. https://doi.org/10.1016/S0169-409X(96)00423-1
2. D. F. Veber, S. R. Johnson, H.-Y. Cheng, B. R. Smith, K. W. Ward, K. D. Kopple. Molecular properties that influence the oral bioavailability of drug candidates. Journal of Medicinal Chemistry 45, 2615-2623, 2002. https://doi.org/10.1021/jm020017n
3. PubChem. National Library of Medicine. https://pubchem.ncbi.nlm.nih.gov
