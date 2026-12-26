<?php
// An invoice, in ordinary PHP.
$items = [
    ['name' => 'Bicycle bell', 'price' => 149.5, 'qty' => 2],
    ['name' => 'Lamp', 'price' => 399, 'qty' => 1],
    ['name' => 'Chain oil', 'price' => 85.25, 'qty' => 3],
];

function lineTotal($item) {
    return $item['price'] * $item['qty'];
}

function discount(float $total, float $rate = 0.1): float {
    if ($total > 500) {
        return round($total * $rate, 2);
    }
    return 0;
}

class Customer {
    public $name;
    private $points = 0;

    public function __construct($name) {
        $this->name = $name;
    }

    public function earn($amount) {
        $this->points += intdiv((int) $amount, 100);
        return $this;
    }

    public function points() {
        return $this->points;
    }

    public function greet() {
        return "Hello, {$this->name}! You have $this->points points.";
    }
}

$total = 0;
foreach ($items as $i => $item) {
    $number = $i + 1;
    $line = lineTotal($item);
    $total += $line;
    echo "$number. {$item['name']} x {$item['qty']}: " . number_format($line, 2) . "\n";
}
$off = discount($total);
echo 'Total: ' . number_format($total, 2) . ', discount: ' . $off . PHP_EOL;
echo "To pay: ", $total - $off, "\n";

$customer = new Customer('Meena');
$customer->earn($total);
$customer->earn(250);
echo $customer->greet(), "\n";

$counts = [];
foreach (['red', 'blue', 'red', 'green', 'blue', 'red'] as $colour) {
    if (!isset($counts[$colour])) {
        $counts[$colour] = 0;
    }
    $counts[$colour]++;
}
foreach ($counts as $colour => $n) {
    echo ucfirst($colour), ' ', str_repeat('*', $n), "\n";
}

$numbers = range(1, 10);
$even = array_filter($numbers, fn($n) => $n % 2 === 0);
echo implode(', ', $even), ' sum ', array_sum($even), "\n";
$squares = array_map(function ($n) { return $n * $n; }, $numbers);
rsort($squares);
echo implode(' ', array_slice($squares, 0, 3)), "\n";
$copy = $numbers;
$copy[] = 11;
echo count($numbers), ' ', count($copy), ' ', 10 / 4, ' ', 0.1 + 0.2, ' ', 2 ** 10, "\n";
$i = 3;
while ($i--) {
    echo $i;
}
echo "\n";
printf("%05d|%-8s|%.3f\n", 42, 'left', 3.14159);
