#include <stdio.h>
#include <string.h>
#include <math.h>

#define COUNT 8
#define LIMIT 30.0

/* Temperature readings, in ordinary C. */
double average(double values[], int n) {
    double sum = 0;
    for (int i = 0; i < n; i++) {
        sum += values[i];
    }
    return sum / n;
}

double spread(double values[], int n) {
    double mean = average(values, n), sum = 0;
    int i;
    for (i = 0; i < n; i++) sum += pow(values[i] - mean, 2);
    return sqrt(sum / n);
}

int is_prime(int n) {
    if (n < 2) return 0;
    for (int d = 2; d * d <= n; d++)
        if (n % d == 0) return 0;
    return 1;
}

long power_of(int base, int exponent) {
    long result = 1;
    while (exponent-- > 0) result *= base;
    return result;
}

void print_row(char mark, int times) {
    for (int i = 0; i < times; i++) putchar(mark);
    putchar('\n');
}

int main(void) {
    double readings[COUNT] = {21.5, 23.0, 35.2, 28.4, 31.1, 19.9, 30.0, 26.7};
    int high = 0, i;

    print_row('=', 20);
    for (i = 0; i < COUNT; i++) {
        if (readings[i] > LIMIT) {
            high++;
            printf("Reading %d is high: %5.1f\n", i + 1, readings[i]);
        }
    }
    printf("Average %.3f, spread %.3f, high %d of %d\n", average(readings, COUNT), spread(readings, COUNT), high, COUNT);

    int grid[3][3] = {{1, 2, 3}, {4, 5, 6}, {7, 8, 9}};
    int diagonal = 0;
    for (i = 0; i < 3; i++) diagonal += grid[i][i];
    printf("Diagonal: %d\n", diagonal);

    printf("Primes:");
    for (i = 1; i <= 30; i++) if (is_prime(i)) printf(" %d", i);
    printf("\n");

    printf("2^20 = %ld, 17/5 = %d, 17%%5 = %d, 17/5.0 = %.1f\n", power_of(2, 20), 17 / 5, 17 % 5, 17 / 5.0);
    char name[] = "Omnifrax";
    int vowels = 0;
    for (i = 0; i < (int) strlen(name); i++) {
        switch (name[i]) {
            case 'a': case 'e': case 'i': case 'o': case 'u': case 'O':
                vowels++;
                break;
            default:
                break;
        }
    }
    printf("%s has %d vowels and starts with %c (%d)\n", name, vowels, name[0], name[0]);
    print_row('-', 20);
    return 0;
}
