---
term: pvm
aliases: python virtual machine
builds_on: bytecode
added: 2026-12-06
---

Python Virtual Machine (PVM): the part of the [[interpreter]] that reads [[bytecode]] one instruction at a time and carries each one out.

It does not turn your program into machine code. The PVM is itself a program already compiled for your CPU, and it performs each bytecode instruction for you.
