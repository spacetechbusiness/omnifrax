import java.util.*;

// A small bank in ordinary Java.
public class Bank {
    static final double RATE = 0.05;
    static int nextNumber = 1001;

    static class Account {
        private final String owner;
        private double balance;
        private final int number;
        private final List<String> history = new ArrayList<>();

        Account(String owner, double balance) {
            this.owner = owner;
            this.balance = balance;
            this.number = nextNumber++;
        }

        void deposit(double amount) {
            if (amount <= 0) {
                throw new IllegalArgumentException("Deposit must be positive");
            }
            balance += amount;
            history.add("deposit " + amount);
        }

        boolean withdraw(double amount) {
            if (amount > balance) return false;
            balance -= amount;
            history.add("withdraw " + amount);
            return true;
        }

        double getBalance() { return balance; }
        String getOwner() { return owner; }
        List<String> getHistory() { return history; }

        @Override
        public String toString() {
            return "#" + number + " " + owner + ": " + String.format("%.2f", balance);
        }
    }

    static double afterYears(double amount, int years) {
        for (int i = 0; i < years; i++) {
            amount = amount * (1 + RATE);
        }
        return amount;
    }

    static int sumOfDigits(int n) {
        int sum = 0;
        while (n > 0) {
            sum += n % 10;
            n /= 10;
        }
        return sum;
    }

    static boolean isPalindrome(String text) {
        int left = 0, right = text.length() - 1;
        while (left < right) {
            if (text.charAt(left++) != text.charAt(right--)) return false;
        }
        return true;
    }

    static String grade(int score) {
        switch (score / 10) {
            case 10:
            case 9: return "A";
            case 8: return "B";
            default: return "C";
        }
    }

    public static void main(String[] args) {
        Account a = new Account("Asha", 500);
        Account b = new Account("Ravi", 1200.5);
        a.deposit(250.25);
        System.out.println(a.withdraw(1000) ? "Paid" : "Not enough money");
        a.withdraw(100);
        System.out.println(a);
        System.out.println(b);
        System.out.println(a.getHistory());
        try {
            a.deposit(-5);
        } catch (IllegalArgumentException e) {
            System.out.println("Refused: " + e.getMessage());
        }

        System.out.printf("After 3 years: %.2f%n", afterYears(1000, 3));
        System.out.println("Digits of 98765: " + sumOfDigits(98765));
        System.out.println(isPalindrome("malayalam") + " " + isPalindrome("tamil"));

        int[] scores = {95, 82, 67, 100};
        int total = 0;
        for (int score : scores) {
            total += score;
            System.out.print(grade(score) + " ");
        }
        System.out.println();
        System.out.println("Average: " + (double) total / scores.length + ", whole: " + total / scores.length);

        Map<String, Integer> stock = new LinkedHashMap<>();
        stock.put("tea", 12);
        stock.put("rice", 40);
        stock.put("tea", stock.get("tea") + 3);
        for (Map.Entry<String, Integer> entry : stock.entrySet()) {
            System.out.println(entry.getKey() + " = " + entry.getValue());
        }
        System.out.println(stock.containsKey("soap") + " " + stock.getOrDefault("soap", 0));

        List<Integer> numbers = new ArrayList<>(Arrays.asList(5, 3, 9, 1));
        Collections.sort(numbers);
        System.out.println(numbers + " " + numbers.size());
        StringBuilder line = new StringBuilder();
        for (int i = 0; i < 5; i++) line.append(i * i).append(i < 4 ? "," : "");
        System.out.println(line.toString());
        System.out.println(7 / 2 + " " + 7 / 2.0 + " " + -7 / 2 + " " + -7 % 3 + " " + (int) 3.99);
        char c = 'A';
        c++;
        System.out.println(c + " " + (int) c + " " + (char) (c + 1));
    }
}
