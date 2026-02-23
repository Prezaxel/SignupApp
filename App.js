import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ActivityIndicator,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * Countries source (external API):
 * REST Countries: https://restcountries.com/v3.1/all
 * We'll request only fields we need to keep it fast.
 */
const COUNTRIES_URL = "https://restcountries.com/v3.1/all?fields=name,cca2";

const initialValues = {
  firstName: "",
  lastName: "",
  genre: null,
  countryCode: "",
  age: "",
  phone: "",
  email: "",
  password: "",
};

export default function App() {
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({
    firstName: false,
    lastName: false,
    genre: false,
    countryCode: false,
    age: false,
    phone: false,
    email: false,
    password: false,
  });

  // Countries
  const [countries, setCountries] = useState([]); // [{ code, label }]
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [countriesError, setCountriesError] = useState("");

  // Form status tracking
  const [lastChangeTs, setLastChangeTs] = useState(0);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Track focus to support "Changing" status
  const focusCountRef = useRef(0);
  const [anyFocused, setAnyFocused] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadCountries() {
      try {
        setCountriesLoading(true);
        setCountriesError("");

        const res = await fetch(COUNTRIES_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        const list = (Array.isArray(data) ? data : [])
            .map((c) => ({
              code: c?.cca2 ?? "",
              label: c?.name?.common ?? "",
            }))
            .filter((c) => c.code && c.label)
            .sort((a, b) => a.label.localeCompare(b.label));

        if (!cancelled) setCountries(list);
      } catch (e) {
        if (!cancelled) {
          setCountriesError(
              "Could not load countries. Check your internet connection."
          );
          setCountries([]);
        }
      } finally {
        if (!cancelled) setCountriesLoading(false);
      }
    }

    loadCountries();
    return () => {
      cancelled = true;
    };
  }, []);

  function markFocused(isFocused) {
    if (isFocused) focusCountRef.current += 1;
    else focusCountRef.current = Math.max(0, focusCountRef.current - 1);
    setAnyFocused(focusCountRef.current > 0);
  }

  function setField(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }));
    setLastChangeTs(Date.now());
  }

  function setFieldTouched(name) {
    setTouched((prev) => ({ ...prev, [name]: true }));
  }

  // ---------- Validation helpers ----------
  function isBlank(s) {
    return !s || !String(s).trim();
  }

  function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).trim());
  }

  function validatePhone(phoneRaw) {
    const phone = String(phoneRaw).trim();
    if (!phone.startsWith("+"))
      return {
        ok: false,
        msg: "Phone must start with + (example: +50588887777).",
      };

    const allowed = /^\+[0-9][0-9\s\-()]*$/;
    if (!allowed.test(phone))
      return { ok: false, msg: "Phone contains invalid characters." };

    const digits = phone.replace(/\D/g, "");
    if (digits.length < 8)
      return { ok: false, msg: "Phone number is too short." };
    if (digits.length > 15)
      return { ok: false, msg: "Phone number is too long." };

    return { ok: true, msg: "" };
  }

  function passwordChecks(pwRaw) {
    const pw = String(pwRaw);
    return {
      len: pw.length >= 8,
      upper: /[A-Z]/.test(pw),
      num: /\d/.test(pw),
      special: /[^A-Za-z0-9]/.test(pw),
    };
  }

  function validateAll(v) {
    const errors = {};

    if (isBlank(v.firstName)) errors.firstName = "First Name is required.";
    if (isBlank(v.lastName)) errors.lastName = "Last Name is required.";
    if (!v.genre) errors.genre = "Please select Male or Female.";
    if (isBlank(v.countryCode)) errors.countryCode = "Please select a country.";

    const ageStr = String(v.age).trim();
    if (isBlank(ageStr)) {
      errors.age = "Age is required.";
    } else {
      const ageNum = Number(ageStr);
      const isInt = Number.isInteger(ageNum);
      if (!isInt) errors.age = "Age must be an integer.";
      else if (ageNum < 18) errors.age = "Age must be at least 18.";
      else if (ageNum > 130) errors.age = "Age must be 130 or less.";
    }

    if (isBlank(v.phone)) {
      errors.phone = "Phone is required.";
    } else {
      const r = validatePhone(v.phone);
      if (!r.ok) errors.phone = r.msg;
    }

    if (isBlank(v.email)) {
      errors.email = "Email is required.";
    } else if (!validateEmail(v.email)) {
      errors.email = "Email format is invalid (example: name@example.com).";
    }

    if (isBlank(v.password)) {
      errors.password = "Password is required.";
    } else {
      const chk = passwordChecks(v.password);
      const missing = [];
      if (!chk.len) missing.push("at least 8 characters");
      if (!chk.upper) missing.push("1 uppercase letter");
      if (!chk.num) missing.push("1 number");
      if (!chk.special) missing.push("1 special character (! @ # $ % etc.)");

      if (missing.length) {
        errors.password = `Password must include: ${missing.join(", ")}.`;
      }
    }

    return errors;
  }

  const allErrors = useMemo(() => validateAll(values), [values]);
  const isValid = Object.keys(allErrors).length === 0;

  const isEmpty = useMemo(() => {
    const v = values;
    return (
        isBlank(v.firstName) &&
        isBlank(v.lastName) &&
        !v.genre &&
        isBlank(v.countryCode) &&
        isBlank(v.age) &&
        isBlank(v.phone) &&
        isBlank(v.email) &&
        isBlank(v.password)
    );
  }, [values]);

  const formStatus = useMemo(() => {
    if (isEmpty) return "Empty";
    if (isValid) return "Ready";

    const now = Date.now();
    const recentlyChanged = now - lastChangeTs < 1500;
    if (anyFocused || recentlyChanged) return "Changing";

    return "Incomplete";
  }, [isEmpty, isValid, lastChangeTs, anyFocused]);

  function showErr(field) {
    return (touched[field] || submitAttempted) && allErrors[field];
  }

  function resetForm() {
    setValues(initialValues);
    setTouched({
      firstName: false,
      lastName: false,
      genre: false,
      countryCode: false,
      age: false,
      phone: false,
      email: false,
      password: false,
    });
    setSubmitAttempted(false);
    setLastChangeTs(0);
  }

  function onSubmit() {
    setSubmitAttempted(true);

    const errs = validateAll(values);
    const ok = Object.keys(errs).length === 0;

    if (ok) {
      Alert.alert("Success", "Your sign-up form was submitted successfully!");
      resetForm();
    } else {
      Alert.alert("Error", "Please fix the highlighted fields and try again.");
      setTouched({
        firstName: true,
        lastName: true,
        genre: true,
        countryCode: true,
        age: true,
        phone: true,
        email: true,
        password: true,
      });
    }
  }

  // ---------- UI Components ----------
  function FieldLabel({ children }) {
    return <Text style={styles.label}>{children}</Text>;
  }

  function ErrorText({ text }) {
    if (!text) return null;
    return <Text style={styles.errorText}>{text}</Text>;
  }

  function RadioRow({ value, selected, onPress }) {
    return (
        <Pressable
            onPress={onPress}
            style={styles.radioRow}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
        >
          <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
            {selected ? <View style={styles.radioInner} /> : null}
          </View>
          <Text style={styles.radioLabel}>{value}</Text>
        </Pressable>
    );
  }

  const countryLabel =
      values.countryCode && countries.length
          ? countries.find((c) => c.code === values.countryCode)?.label
          : "";

  const placeholderColor = "#94a3b8";

  return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
            style={styles.app}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>Sign-Up Form</Text>

            <Text style={styles.status}>
              Form Status: <Text style={styles.statusValue}>{formStatus}</Text>
            </Text>

            {/* First Name */}
            <FieldLabel>First Name</FieldLabel>
            <TextInput
                value={values.firstName}
                onChangeText={(t) => setField("firstName", t)}
                onBlur={() => {
                  setFieldTouched("firstName");
                  markFocused(false);
                }}
                onFocus={() => markFocused(true)}
                placeholder="Enter first name"
                placeholderTextColor={placeholderColor}
                style={[styles.input, showErr("firstName") && styles.inputError]}
                autoCapitalize="words"
            />
            <ErrorText text={showErr("firstName")} />

            {/* Last Name */}
            <FieldLabel>Last Name</FieldLabel>
            <TextInput
                value={values.lastName}
                onChangeText={(t) => setField("lastName", t)}
                onBlur={() => {
                  setFieldTouched("lastName");
                  markFocused(false);
                }}
                onFocus={() => markFocused(true)}
                placeholder="Enter last name"
                placeholderTextColor={placeholderColor}
                style={[styles.input, showErr("lastName") && styles.inputError]}
                autoCapitalize="words"
            />
            <ErrorText text={showErr("lastName")} />

            {/* Genre */}
            <FieldLabel>Genre</FieldLabel>
            <View accessibilityRole="radiogroup" style={styles.radioGroup}>
              <RadioRow
                  value="Male"
                  selected={values.genre === "Male"}
                  onPress={() => {
                    setField("genre", "Male");
                    setFieldTouched("genre");
                  }}
              />
              <RadioRow
                  value="Female"
                  selected={values.genre === "Female"}
                  onPress={() => {
                    setField("genre", "Female");
                    setFieldTouched("genre");
                  }}
              />
            </View>
            <ErrorText text={showErr("genre")} />

            {/* Country */}
            <FieldLabel>Country</FieldLabel>
            <View
                style={[
                  styles.pickerWrap,
                  showErr("countryCode") && styles.inputError,
                ]}
            >
              {countriesLoading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator />
                    <Text style={styles.loadingText}>Loading countries...</Text>
                  </View>
              ) : countriesError ? (
                  <Text style={styles.errorText}>{countriesError}</Text>
              ) : (
                  <Picker
                      selectedValue={values.countryCode}
                      onValueChange={(val) => {
                        setField("countryCode", val);
                        setFieldTouched("countryCode");
                      }}
                      style={styles.picker}
                      dropdownIconColor="white"
                  >
                    <Picker.Item label="Select a country..." value="" />
                    {countries.map((c) => (
                        <Picker.Item key={c.code} label={c.label} value={c.code} />
                    ))}
                  </Picker>
              )}
            </View>
            {values.countryCode ? (
                <Text style={styles.helper}>Selected: {countryLabel}</Text>
            ) : null}
            <ErrorText text={showErr("countryCode")} />

            {/* Age */}
            <FieldLabel>Age</FieldLabel>
            <TextInput
                value={values.age}
                onChangeText={(t) => setField("age", t.replace(/[^\d]/g, ""))}
                onBlur={() => {
                  setFieldTouched("age");
                  markFocused(false);
                }}
                onFocus={() => markFocused(true)}
                placeholder="Enter age (18 - 130)"
                placeholderTextColor={placeholderColor}
                keyboardType="number-pad"
                style={[styles.input, showErr("age") && styles.inputError]}
            />
            <ErrorText text={showErr("age")} />

            {/* Phone */}
            <FieldLabel>Phone</FieldLabel>
            <TextInput
                value={values.phone}
                onChangeText={(t) => setField("phone", t)}
                onBlur={() => {
                  setFieldTouched("phone");
                  markFocused(false);
                }}
                onFocus={() => markFocused(true)}
                placeholder="Example: +50588887777 or +1 202-555-0123"
                placeholderTextColor={placeholderColor}
                keyboardType="phone-pad"
                style={[styles.input, showErr("phone") && styles.inputError]}
            />
            <ErrorText text={showErr("phone")} />

            {/* Email */}
            <FieldLabel>Email</FieldLabel>
            <TextInput
                value={values.email}
                onChangeText={(t) => setField("email", t)}
                onBlur={() => {
                  setFieldTouched("email");
                  markFocused(false);
                }}
                onFocus={() => markFocused(true)}
                placeholder="name@example.com"
                placeholderTextColor={placeholderColor}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.input, showErr("email") && styles.inputError]}
            />
            <ErrorText text={showErr("email")} />

            {/* Password */}
            <FieldLabel>Password</FieldLabel>
            <TextInput
                value={values.password}
                onChangeText={(t) => setField("password", t)}
                onBlur={() => {
                  setFieldTouched("password");
                  markFocused(false);
                }}
                onFocus={() => markFocused(true)}
                placeholder="Create a strong password"
                placeholderTextColor={placeholderColor}
                secureTextEntry
                autoCapitalize="none"
                style={[styles.input, showErr("password") && styles.inputError]}
            />
            <ErrorText text={showErr("password")} />

            {/* Submit */}
            <Pressable onPress={onSubmit} style={styles.submitBtn}>
              <Text style={styles.submitText}>Submit</Text>
            </Pressable>

            <Text style={styles.footerNote}>
              Country data is loaded from REST Countries (external API).
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#0b1220" },
  app: { flex: 1, backgroundColor: "#0b1220" },

  container: {
    padding: 16,
    paddingBottom: 40,
    gap: 10,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: "white",
    marginBottom: 6,
  },
  status: { color: "#cbd5e1", marginBottom: 10, fontSize: 14 },
  statusValue: { color: "white", fontWeight: "700" },

  label: { color: "#e2e8f0", fontWeight: "700", marginTop: 8 },
  helper: { color: "#94a3b8", marginTop: 4 },

  input: {
    backgroundColor: "#111a2e",
    borderWidth: 1,
    borderColor: "#223155",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "white",
  },
  inputError: {
    borderColor: "#ef4444",
  },
  errorText: { color: "#fca5a5", marginTop: 4 },

  radioGroup: {
    backgroundColor: "#111a2e",
    borderWidth: 1,
    borderColor: "#223155",
    borderRadius: 10,
    padding: 10,
    gap: 10,
  },
  radioRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#94a3b8",
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterSelected: {
    borderColor: "white",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "white",
  },
  radioLabel: { color: "white", fontSize: 16, fontWeight: "600" },

  pickerWrap: {
    backgroundColor: "#111a2e",
    borderWidth: 1,
    borderColor: "#223155",
    borderRadius: 10,
    overflow: "hidden",
  },
  picker: {
    color: "white",
  },

  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
  },
  loadingText: { color: "#cbd5e1" },

  submitBtn: {
    marginTop: 14,
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  submitText: { color: "white", fontWeight: "800", fontSize: 16 },

  footerNote: { color: "#94a3b8", marginTop: 14, fontSize: 12 },
});