import React, { useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { searchAddress, type GeocodeResult } from "../api/geocoding";

interface Props {
  placeholder: string;
  onSelect: (result: GeocodeResult) => void;
}

let searchSeq = 0;

export default function AddressSearch({ placeholder, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);

  async function handleChange(text: string) {
    setQuery(text);
    const seq = ++searchSeq;
    if (text.trim().length < 3) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const found = await searchAddress(text);
      if (seq === searchSeq) setResults(found);
    } finally {
      if (seq === searchSeq) setLoading(false);
    }
  }

  function handleSelect(result: GeocodeResult) {
    setQuery(result.displayName);
    setResults([]);
    onSelect(result);
  }

  return (
    <View>
      <View style={styles.inputRow}>
        <TextInput style={styles.input} placeholder={placeholder} value={query} onChangeText={handleChange} />
        {loading && <ActivityIndicator style={styles.spinner} />}
      </View>
      {results.length > 0 && (
        <View style={styles.dropdown}>
          <FlatList
            data={results}
            keyExtractor={(item, idx) => `${item.lat},${item.lng},${idx}`}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.row} onPress={() => handleSelect(item)}>
                <Text numberOfLines={2} style={styles.rowText}>
                  {item.displayName}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  inputRow: { position: "relative", justifyContent: "center" },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    backgroundColor: "#fff",
  },
  spinner: { position: "absolute", right: 12 },
  dropdown: {
    backgroundColor: "#fff",
    borderRadius: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: "#eee",
    maxHeight: 180,
  },
  row: { padding: 12, borderBottomWidth: 1, borderBottomColor: "#f0f0f0" },
  rowText: { fontSize: 13, color: "#333" },
});
