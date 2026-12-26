      * A small payroll, in COBOL.
       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYROLL.
       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01  WS-RATE            PIC 9(3)V99 VALUE 125.50.
       01  WS-HOURS           PIC 9(3) VALUE ZERO.
       01  WS-GROSS           PIC 9(6)V99 VALUE ZERO.
       01  WS-TAX             PIC 9(6)V99 VALUE ZERO.
       01  WS-NET             PIC S9(6)V99 VALUE ZERO.
       01  WS-TOTAL           PIC 9(7)V99 VALUE ZERO.
       01  WS-INDEX           PIC 9(2) VALUE 1.
       01  WS-LEVEL           PIC X(6) VALUE SPACES.
           88  IS-HIGH        VALUE "HIGH".
       01  WS-TABLE.
           05  WS-WORKER OCCURS 3 TIMES.
               10  WS-NAME    PIC X(8).
               10  WS-WORKED  PIC 9(3).
       01  WS-SMALL           PIC 9(2) VALUE 95.
       PROCEDURE DIVISION.
       MAIN-PART.
           MOVE "ASHA" TO WS-NAME(1).
           MOVE 40 TO WS-WORKED(1).
           MOVE "RAVI" TO WS-NAME(2).
           MOVE 52 TO WS-WORKED(2).
           MOVE "MEENAKSHI" TO WS-NAME(3).
           MOVE 8 TO WS-WORKED(3).
           PERFORM PAY-ONE VARYING WS-INDEX FROM 1 BY 1
               UNTIL WS-INDEX > 3.
           DISPLAY "TOTAL " WS-TOTAL.
           ADD 10 TO WS-SMALL.
           DISPLAY "SMALL " WS-SMALL.
           SUBTRACT 500 FROM WS-NET.
           DISPLAY "NET " WS-NET.
           PERFORM 3 TIMES
               DISPLAY "*" WITH NO ADVANCING
           END-PERFORM.
           DISPLAY " END".
           STOP RUN.
       PAY-ONE.
           MOVE WS-WORKED(WS-INDEX) TO WS-HOURS.
           IF WS-HOURS > 45
               COMPUTE WS-GROSS = 45 * WS-RATE
                   + (WS-HOURS - 45) * WS-RATE * 1.5
           ELSE
               MULTIPLY WS-HOURS BY WS-RATE GIVING WS-GROSS
           END-IF.
           EVALUATE TRUE
               WHEN WS-GROSS > 6000
                   COMPUTE WS-TAX ROUNDED = WS-GROSS * 0.2
                   MOVE "HIGH" TO WS-LEVEL
               WHEN WS-GROSS > 2000
                   COMPUTE WS-TAX ROUNDED = WS-GROSS * 0.1
                   MOVE "MIDDLE" TO WS-LEVEL
               WHEN OTHER
                   MOVE ZERO TO WS-TAX
                   MOVE "LOW" TO WS-LEVEL
           END-EVALUATE.
           SUBTRACT WS-TAX FROM WS-GROSS GIVING WS-NET.
           ADD WS-NET TO WS-TOTAL.
           DISPLAY WS-NAME(WS-INDEX) " " WS-LEVEL " " WS-GROSS
               " " WS-TAX " " WS-NET.
           IF IS-HIGH DISPLAY "  CHECK " WS-HOURS " HOURS".
