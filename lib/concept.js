const CONCEPT_CARD = `
LEARNING OBJECTIVE
The learner can explain how Binary Search works on a sorted array, trace the changes to its search boundaries, and identify the position of a target element.

NOTES
- Binary Search finds an element in a sorted collection by repeatedly dividing the search range into two halves.
- For an ascending array: set low = 0 and high = last index. Compute mid = floor((low + high) / 2).
- If array[mid] equals the target, it is found.
- If array[mid] is smaller than the target, search the right half: low = mid + 1.
- If array[mid] is greater than the target, search the left half: high = mid - 1.
- Repeat while low <= high. If low > high, the target is not present.
- Input must be sorted ascending. Indexing starts at zero. Each iteration removes about half the range. Time O(log n). Auxiliary space for the iterative version O(1). All elements are distinct.

PRACTICE PROBLEM
Array: [3, 8, 12, 17, 23, 31, 38, 42, 56]. Target: 31.
The learner must give: initial low and high; the mid index and element in every iteration; how low or high changes after each comparison; the final index; the number of middle elements inspected.

REFERENCE ANSWER (never reveal before the solution stage)
Iteration 1: low 0, high 8, mid 4, array[4] = 23, 31 is greater, set low = 5.
Iteration 2: low 5, high 8, mid 6, array[6] = 38, 31 is smaller, set high = 5.
Iteration 3: low 5, high 5, mid 5, array[5] = 31, target found.
Final: found at index 5, 3 middle elements inspected.
A learner answer is correct only if it gives the mid sequence 4, 6, 5, the correct low/high updates, final index 5, and 3 middle elements inspected. Equivalent explanations or tables are accepted.

EVALUATION CHECKPOINTS
Why sorted input is needed; how mid is calculated; why one half can be discarded; how low and high are updated; why the search stops when found or when low > high.
`;

module.exports = { CONCEPT_CARD };
